import { beforeEach, describe, expect, it, vi } from 'vitest';
import Anthropic from '@anthropic-ai/sdk';
import type { AssistantEvent } from '@/lib/assistant';
import { runAssistantTool } from '@/server/assistant/tools';
import {
  failureReason,
  runAssistant,
  type ModelStream,
  type OpenModelStream,
} from '@/server/assistant/run';
import type { AssistantBudget, LimitReached } from '@/server/assistant/usage';

vi.mock('@/server/assistant/tools', () => ({
  ASSISTANT_TOOLS: [],
  runAssistantTool: vi.fn(async () => ({ isError: false, content: '{"balance":"500.00 EGP"}' })),
}));

type Reply = {
  stopReason: Anthropic.Beta.Messages.BetaMessage['stop_reason'];
  texts?: string[];
  toolCalls?: { id: string; name: string; input: unknown }[];
};

function fakeStream({ stopReason, texts = [], toolCalls = [] }: Reply): ModelStream {
  const content = [
    ...texts.map((text) => ({ type: 'text', text })),
    ...toolCalls.map((call) => ({ type: 'tool_use', ...call })),
  ];
  return {
    async *[Symbol.asyncIterator]() {
      for (const text of texts) {
        yield {
          type: 'content_block_delta',
          index: 0,
          delta: { type: 'text_delta', text },
        } as Anthropic.Beta.Messages.BetaRawMessageStreamEvent;
      }
    },
    finalMessage: async () =>
      ({ content, stop_reason: stopReason }) as unknown as Anthropic.Beta.Messages.BetaMessage,
  };
}

function scriptedModel(replies: Reply[]) {
  const requests: Parameters<OpenModelStream>[0][] = [];
  const openStream: OpenModelStream = (params) => {
    requests.push(structuredClone(params));
    const reply = replies[requests.length - 1] ?? replies.at(-1)!;
    return fakeStream(reply);
  };
  return { openStream, requests };
}

/** Never at a limit, and keeps what was recorded. */
function fakeBudget(limits: (LimitReached | null)[] = []) {
  const recorded: Parameters<AssistantBudget['record']>[0][] = [];
  let checks = 0;
  const budget: AssistantBudget = {
    limitReached: async () => limits[checks++] ?? null,
    record: async (round) => {
      recorded.push(round);
    },
  };
  return { budget, recorded, checkCount: () => checks };
}

const viewer = {
  workspaceId: 'ws-1',
  userId: 'user-1',
  role: 'RESIDENT' as const,
  now: new Date(),
};

async function collect(openStream: OpenModelStream) {
  const events: AssistantEvent[] = [];
  for await (const event of runAssistant({
    openStream,
    budget: fakeBudget().budget,
    viewer,
    system: [{ type: 'text', text: 'system' }],
    turns: [{ role: 'user', text: 'How much do I owe?' }],
  })) {
    events.push(event);
  }
  return events;
}

beforeEach(() => {
  vi.mocked(runAssistantTool).mockClear();
});

describe('runAssistant lookup status', () => {
  it('says it is looking things up as soon as a tool call starts, before the round ends', async () => {
    const finalMessage = vi.fn(
      async () =>
        ({
          content: [{ type: 'tool_use', id: 't1', name: 'my_units', input: {} }],
          stop_reason: 'tool_use',
        }) as unknown as Anthropic.Beta.Messages.BetaMessage,
    );
    const stream: ModelStream = {
      async *[Symbol.asyncIterator]() {
        yield {
          type: 'content_block_start',
          index: 0,
          content_block: { type: 'tool_use', id: 't1', name: 'my_units', input: {} },
        } as unknown as Anthropic.Beta.Messages.BetaRawMessageStreamEvent;
      },
      finalMessage,
    };
    const run = runAssistant({
      openStream: () => stream,
      budget: fakeBudget().budget,
      viewer,
      system: [{ type: 'text', text: 'system' }],
      turns: [{ role: 'user', text: 'How much do I owe?' }],
    });

    const first = await run.next();

    expect(first.value).toEqual({ type: 'lookup' });
    expect(finalMessage).not.toHaveBeenCalled();
    await run.return(undefined);
  });
});

describe('runAssistant', () => {
  it('streams a direct answer', async () => {
    const { openStream, requests } = scriptedModel([
      { stopReason: 'end_turn', texts: ['Hello', ' there'] },
    ]);

    expect(await collect(openStream)).toEqual([
      { type: 'text', text: 'Hello' },
      { type: 'text', text: ' there' },
      { type: 'done', truncated: false },
    ]);
    expect(requests[0]).toMatchObject({
      model: 'claude-opus-5-5',
      thinking: { type: 'adaptive' },
      output_config: { effort: 'low' },
      fallbacks: 'default',
    });
  });

  it('runs the tools as the signed-in viewer and sends every result back in one message', async () => {
    const { openStream, requests } = scriptedModel([
      {
        stopReason: 'tool_use',
        toolCalls: [
          { id: 'call-1', name: 'my_units', input: {} },
          { id: 'call-2', name: 'announcements', input: {} },
        ],
      },
      { stopReason: 'end_turn', texts: ['You owe 500 EGP.'] },
    ]);

    const events = await collect(openStream);

    // Once the lookups are back, the person is told the answer is being written.
    expect(events).toEqual([
      { type: 'lookup' },
      { type: 'writing' },
      { type: 'text', text: 'You owe 500 EGP.' },
      { type: 'done', truncated: false },
    ]);
    expect(runAssistantTool).toHaveBeenCalledWith(viewer, 'my_units', {});
    expect(runAssistantTool).toHaveBeenCalledWith(viewer, 'announcements', {});
    const results = requests[1].messages.at(-1);
    expect(results?.role).toBe('user');
    expect(results?.content).toEqual([
      expect.objectContaining({ type: 'tool_result', tool_use_id: 'call-1', is_error: false }),
      expect.objectContaining({ type: 'tool_result', tool_use_id: 'call-2', is_error: false }),
    ]);
  });

  it('turns a failed lookup into an error result instead of failing the answer', async () => {
    vi.mocked(runAssistantTool).mockRejectedValueOnce(new Error('database down'));
    const { openStream, requests } = scriptedModel([
      { stopReason: 'tool_use', toolCalls: [{ id: 'call-1', name: 'my_units', input: {} }] },
      { stopReason: 'end_turn', texts: ['Try again later.'] },
    ]);

    await collect(openStream);

    expect(requests[1].messages.at(-1)?.content).toEqual([
      expect.objectContaining({ tool_use_id: 'call-1', is_error: true }),
    ]);
  });

  it('continues a paused turn', async () => {
    const { openStream, requests } = scriptedModel([
      { stopReason: 'pause_turn' },
      { stopReason: 'end_turn', texts: ['Done'] },
    ]);

    expect((await collect(openStream)).at(-1)).toEqual({ type: 'done', truncated: false });
    expect(requests).toHaveLength(2);
  });

  it.each([
    ['refusal', { type: 'error', reason: 'refused' }],
    ['max_tokens', { type: 'done', truncated: true }],
  ] as const)('ends on %s', async (stopReason, last) => {
    const { openStream } = scriptedModel([{ stopReason }]);

    expect((await collect(openStream)).at(-1)).toEqual(last);
  });

  it('gives up after too many rounds of lookups', async () => {
    const { openStream, requests } = scriptedModel([
      { stopReason: 'tool_use', toolCalls: [{ id: 'call', name: 'my_units', input: {} }] },
    ]);

    expect((await collect(openStream)).at(-1)).toEqual({ type: 'error', reason: 'too-long' });
    expect(requests.length).toBeLessThanOrEqual(6);
  });
});

describe('runAssistant daily limits', () => {
  type Event = Anthropic.Beta.Messages.BetaRawMessageStreamEvent;

  function messageStart(input: number): Event {
    return {
      type: 'message_start',
      message: { usage: { input_tokens: input, output_tokens: 1 } },
    } as unknown as Event;
  }

  function messageDelta(output: number): Event {
    return {
      type: 'message_delta',
      delta: { stop_reason: 'end_turn' },
      usage: { output_tokens: output, input_tokens: null },
    } as unknown as Event;
  }

  const textEvent = (text: string) =>
    ({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }) as Event;

  function streamOf(
    events: Event[],
    final: Partial<Anthropic.Beta.Messages.BetaMessage> | Error,
  ): ModelStream {
    return {
      async *[Symbol.asyncIterator]() {
        yield* events;
      },
      finalMessage: async () => {
        if (final instanceof Error) {
          throw final;
        }
        return final as Anthropic.Beta.Messages.BetaMessage;
      },
    };
  }

  function run(openStream: OpenModelStream, budget: AssistantBudget) {
    return runAssistant({
      openStream,
      budget,
      viewer,
      system: [{ type: 'text', text: 'system' }],
      turns: [{ role: 'user', text: 'How much do I owe?' }],
    });
  }

  async function drain(events: AsyncGenerator<AssistantEvent>) {
    const seen: AssistantEvent[] = [];
    for await (const event of events) {
      seen.push(event);
    }
    return seen;
  }

  it.each(['workspace', 'total'] as const)(
    'does not call the model when the %s limit is already reached',
    async (limit) => {
      const { budget, recorded } = fakeBudget([limit]);
      const openStream = vi.fn<OpenModelStream>();

      expect(await drain(run(openStream, budget))).toEqual([
        { type: 'error', reason: 'daily-limit' },
      ]);
      expect(openStream).not.toHaveBeenCalled();
      expect(recorded).toEqual([]);
    },
  );

  it('checks again before every round and stops between rounds', async () => {
    const { budget, checkCount } = fakeBudget([null, 'workspace']);
    const { openStream, requests } = scriptedModel([
      { stopReason: 'tool_use', toolCalls: [{ id: 'call-1', name: 'my_units', input: {} }] },
      { stopReason: 'end_turn', texts: ['never sent'] },
    ]);

    const events = await drain(run(openStream, budget));

    expect(events.at(-1)).toEqual({ type: 'error', reason: 'daily-limit' });
    expect(requests).toHaveLength(1);
    expect(checkCount()).toBe(2);
  });

  it('records the final usage of every round, input and output', async () => {
    const { budget, recorded } = fakeBudget();
    const replies = [
      streamOf([messageStart(1000), messageDelta(50)], {
        content: [{ type: 'tool_use', id: 'c1', name: 'my_units', input: {} }],
        stop_reason: 'tool_use',
        usage: { input_tokens: 1000, output_tokens: 50, cache_read_input_tokens: 200 },
      } as unknown as Anthropic.Beta.Messages.BetaMessage),
      streamOf([messageStart(1300), textEvent('Hi'), messageDelta(20)], {
        content: [{ type: 'text', text: 'Hi' }],
        stop_reason: 'end_turn',
        usage: { input_tokens: 1300, output_tokens: 20 },
      } as unknown as Anthropic.Beta.Messages.BetaMessage),
    ];
    let opened = 0;

    await drain(run(() => replies[opened++], budget));

    expect(recorded).toEqual([
      expect.objectContaining({
        round: 0,
        outcome: 'complete',
        tokens: { input: 1000, output: 50, cacheRead: 200, cacheWrite: 0 },
      }),
      expect.objectContaining({
        round: 1,
        outcome: 'complete',
        tokens: { input: 1300, output: 20, cacheRead: 0, cacheWrite: 0 },
      }),
    ]);
  });

  it('records what a failed reply used before it broke', async () => {
    const { budget, recorded } = fakeBudget();
    const stream = streamOf([messageStart(900), messageDelta(40)], new Error('connection lost'));

    await expect(drain(run(() => stream, budget))).rejects.toThrow('connection lost');
    expect(recorded).toEqual([
      expect.objectContaining({
        outcome: 'failed',
        tokens: { input: 900, output: 40, cacheRead: 0, cacheWrite: 0 },
      }),
    ]);
  });

  it('records what a cancelled reply used so far', async () => {
    const { budget, recorded } = fakeBudget();
    const stream = streamOf([messageStart(700), textEvent('Hel'), messageDelta(5)], {});
    const events = run(() => stream, budget);

    expect((await events.next()).value).toEqual({ type: 'text', text: 'Hel' });
    await events.return(undefined);

    expect(recorded).toEqual([
      expect.objectContaining({
        outcome: 'cancelled',
        tokens: { input: 700, output: 1, cacheRead: 0, cacheWrite: 0 },
      }),
    ]);
  });
});

describe('failureReason', () => {
  function apiError(status: number) {
    return Anthropic.APIError.generate(status, { error: {} }, 'failed', new Headers());
  }

  it.each([429, 500, 529])('calls a %s busy', (status) => {
    expect(failureReason(apiError(status))).toBe('busy');
  });

  it.each([
    ['a bad request', apiError(400)],
    ['an unexpected error', new Error('boom')],
  ])('calls %s a failure', (_name, error) => {
    expect(failureReason(error)).toBe('failed');
  });
});
