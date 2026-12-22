import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import type { AssistantEvent, AssistantTurn } from '@/lib/assistant';
import { ASSISTANT_TOOLS, runAssistantTool, type AssistantViewer } from './tools';
import { UsageTracker, type AssistantBudget, type RoundOutcome } from './usage';

type StreamParams = Parameters<Anthropic['beta']['messages']['stream']>[0];
type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type ToolUseBlock = Anthropic.Beta.Messages.BetaToolUseBlock;
type ToolResult = Anthropic.Beta.Messages.BetaToolResultBlockParam;

/** Tests pass in a fake. */
export type ModelStream = AsyncIterable<Anthropic.Beta.Messages.BetaRawMessageStreamEvent> & {
  finalMessage(): Promise<Anthropic.Beta.Messages.BetaMessage>;
};
export type OpenModelStream = (params: StreamParams) => ModelStream;

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 16000;
/** A lookup needs one or two calls. */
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
  budget: AssistantBudget;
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

export async function* runAssistant({
  openStream,
  budget,
  viewer,
  system,
  turns,
}: RunInput): AsyncGenerator<AssistantEvent> {
  const messages: MessageParam[] = turns.map((turn) => ({ role: turn.role, content: turn.text }));

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    // Checked before every round, as one question can take several.
    if (await budget.limitReached()) {
      yield { type: 'error', reason: 'daily-limit' };
      return;
    }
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
    const usage = new UsageTracker();
    // Stays 'cancelled' if the member closes the answer while a yield is waiting.
    let outcome: RoundOutcome = 'cancelled';
    let message: Anthropic.Beta.Messages.BetaMessage;
    try {
      for await (const event of stream) {
        usage.observe(event);
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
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
      message = await stream.finalMessage();
      if (message.usage) {
        usage.finish(message.usage);
      }
      outcome = 'complete';
    } catch (error) {
      outcome = 'failed';
      throw error;
    } finally {
      const tokens = usage.tokens();
      if (tokens) {
        await budget.record({ round, outcome, model: MODEL, tokens });
      }
    }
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
        yield { type: 'writing' };
        continue;
      }
      default:
        yield { type: 'done', truncated: false };
        return;
    }
  }
  yield { type: 'error', reason: 'too-long' };
}

export function failureReason(error: unknown): 'busy' | 'failed' {
  const status = error instanceof Anthropic.APIError ? (error.status ?? 0) : 0;
  return status === TOO_MANY_REQUESTS || status >= FIRST_SERVER_ERROR ? 'busy' : 'failed';
}
