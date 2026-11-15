import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { AssistantEvent, AssistantTurn } from '@/lib/assistant';
import { ASSISTANT_TOOLS, runAssistantTool, type AssistantViewer } from './tools';

type StreamParams = Parameters<Anthropic['beta']['messages']['stream']>[0];
type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;
type ToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam;

/** What the loop needs from the SDK; tests hand in a fake. */
export type ModelStream = AsyncIterable<Anthropic.Beta.Messages.BetaRawMessageStreamEvent> & {
  finalMessage(): Promise<Anthropic.Beta.Messages.BetaMessage>;
};
export type OpenModelStream = (params: StreamParams) => ModelStream;

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 16000;
/** Model calls allowed for one question; a lookup needs one or two. */
const MAX_ROUNDS = 6;
/** If Opus declines a request, the API retries it on its default fallback model. */
const SERVER_SIDE_FALLBACK_BETA = 'server-side-fallback-2026-07-01';
const TOO_MANY_REQUESTS = 429;
const FIRST_SERVER_ERROR = 500;

export function openAnthropicStream(client: Anthropic): OpenModelStream {
  return (params) => client.beta.messages.stream(params);
}

type RunInput = {
  openStream: OpenModelStream;
  viewer: AssistantViewer;
  system: Anthropic.Beta.Messages.BetaTextBlockParam[];
  turns: AssistantTurn[];
};

async function runToolCalls(viewer: AssistantViewer, calls: ToolUseBlock[]): Promise<ToolResult[]> {
  return Promise.all(
    calls.map(async (call) => {
      const result = await runAssistantTool(viewer, call.name, call.input).catch(() => ({
        isError: true,
        content: 'The lookup failed. Tell the member to try again later.',
      }));
      return {
        type: 'tool_result',
        tool_use_id: call.id,
        content: result.content,
        is_error: result.isError,
      };
    }),
  );
}

/**
 * TEMPORARY, to be removed once measured: when the model's events reach this server in one
 * round, logged without any content, to tell whether the answer text arrives here in a burst.
 */
function roundTimer(round: number) {
  const started = Date.now();
  const marks = { firstEventMs: -1, firstTextMs: -1, lastTextMs: -1, textDeltas: 0 };
  return {
    sawEvent() {
      if (marks.firstEventMs < 0) {
        marks.firstEventMs = Date.now() - started;
      }
    },
    sawText() {
      const at = Date.now() - started;
      if (marks.firstTextMs < 0) {
        marks.firstTextMs = at;
      }
      marks.lastTextMs = at;
      marks.textDeltas += 1;
    },
    report(stopReason: string | null) {
      console.info(`[sakai-timing] ${JSON.stringify({ round, ...marks, stopReason })}`);
    },
  };
}

/** Answers the last question in `turns`, streaming the reply as it is written. */
export async function* runAssistant({
  openStream,
  viewer,
  system,
  turns,
}: RunInput): AsyncGenerator<AssistantEvent> {
  const messages: MessageParam[] = turns.map((turn) => ({ role: turn.role, content: turn.text }));

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const stream = openStream({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low' },
      system,
      tools: ASSISTANT_TOOLS,
      messages,
      betas: [SERVER_SIDE_FALLBACK_BETA],
      fallbacks: 'default',
    });
    let lookingUp = false;
    const timer = roundTimer(round);
    for await (const event of stream) {
      timer.sawEvent();
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        timer.sawText();
        yield { type: 'text', text: event.delta.text };
      }
      // Tell the person at once, not after the model finishes writing the whole request.
      if (
        !lookingUp &&
        event.type === 'content_block_start' &&
        event.content_block.type === 'tool_use'
      ) {
        lookingUp = true;
        yield { type: 'lookup' };
      }
    }
    const message = await stream.finalMessage();
    timer.report(message.stop_reason);
    messages.push({ role: 'assistant', content: message.content });

    switch (message.stop_reason) {
      case 'refusal':
        yield { type: 'error', reason: 'refused' };
        return;
      case 'max_tokens':
        yield { type: 'done', truncated: true };
        return;
      case 'pause_turn':
        continue;
      case 'tool_use': {
        if (!lookingUp) {
          yield { type: 'lookup' };
        }
        const calls = message.content.filter(
          (block): block is ToolUseBlock => block.type === 'tool_use',
        );
        messages.push({ role: 'user', content: await runToolCalls(viewer, calls) });
        continue;
      }
      default:
        yield { type: 'done', truncated: false };
        return;
    }
  }
  yield { type: 'error', reason: 'too-long' };
}

/** Maps an API failure to what the person is told; anything unexpected is a plain failure. */
export function failureReason(error: unknown): 'busy' | 'failed' {
  const status = error instanceof Anthropic.APIError ? (error.status ?? 0) : 0;
  return status === TOO_MANY_REQUESTS || status >= FIRST_SERVER_ERROR ? 'busy' : 'failed';
}
