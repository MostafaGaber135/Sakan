import {
  splitEventLines,
  type AssistantEvent,
  type AssistantFailure,
  type AssistantTurn,
} from '@/lib/assistant';

/** Why an answer did not arrive; `limited` means the person asked too many questions this hour. */
export type SakaiFailure = AssistantFailure | 'limited';

const TOO_MANY_REQUESTS = 429;

type RequestAnswerInput = {
  workspaceId: string;
  turns: AssistantTurn[];
  signal: AbortSignal;
  onEvent: (event: Exclude<AssistantEvent, { type: 'error' }>) => void;
};

/** Asks Sakai and hands each streamed event to `onEvent`; resolves to the failure, if any. */
export async function requestAnswer({
  workspaceId,
  turns,
  signal,
  onEvent,
}: RequestAnswerInput): Promise<SakaiFailure | null> {
  const response = await fetch(`/api/workspaces/${workspaceId}/assistant`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ turns }),
    signal,
  });
  if (response.status === TOO_MANY_REQUESTS) {
    return 'limited';
  }
  if (!response.ok || !response.body) {
    return 'failed';
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return null;
    }
    const { events, rest } = splitEventLines(buffer + value);
    buffer = rest;
    for (const event of events) {
      if (event.type === 'error') {
        return event.reason;
      }
      onEvent(event);
    }
  }
}
