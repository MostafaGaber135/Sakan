import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/server/db';
import { pruneRateLimits } from '@/server/rate-limit';
import {
  DEFAULT_DAILY_TOKENS_PER_WORKSPACE,
  DEFAULT_DAILY_TOKENS_TOTAL,
  UsageTracker,
  addTokensToday,
  readAssistantLimits,
  tokensOf,
  tokensUsedToday,
  workspaceBudget,
} from '@/server/assistant/usage';
import { resetDatabase } from '../helpers';

type Usage = Anthropic.Beta.Messages.BetaUsage;
const NOON = new Date('2026-12-22T12:00:00Z');
const tokens = (input: number, output = 0) => ({ input, output, cacheRead: 0, cacheWrite: 0 });

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('readAssistantLimits', () => {
  it('uses 200,000 per workspace and 500,000 in total by default', () => {
    expect(readAssistantLimits({})).toEqual({ perWorkspace: 200_000, total: 500_000 });
    expect(DEFAULT_DAILY_TOKENS_PER_WORKSPACE).toBe(200_000);
    expect(DEFAULT_DAILY_TOKENS_TOTAL).toBe(500_000);
  });

  it('reads both limits from the environment', () => {
    expect(
      readAssistantLimits({
        ASSISTANT_DAILY_TOKENS_PER_WORKSPACE: '1000',
        ASSISTANT_DAILY_TOKENS_TOTAL: '5000',
      }),
    ).toEqual({ perWorkspace: 1000, total: 5000 });
  });

  it.each(['', 'abc', '0', '-5', '1.5'])('falls back to the default for %j', (value) => {
    expect(
      readAssistantLimits({
        ASSISTANT_DAILY_TOKENS_PER_WORKSPACE: value,
        ASSISTANT_DAILY_TOKENS_TOTAL: value,
      }),
    ).toEqual({ perWorkspace: 200_000, total: 500_000 });
  });
});

describe('tokensOf', () => {
  it('counts input, output and cache tokens', () => {
    expect(
      tokensOf({
        input_tokens: 10,
        output_tokens: 20,
        cache_read_input_tokens: 30,
        cache_creation_input_tokens: 40,
        iterations: null,
      }),
    ).toEqual({ input: 10, output: 20, cacheRead: 30, cacheWrite: 40 });
  });

  it('counts the declined model too when the per-model entries add up to more', () => {
    const usage = {
      input_tokens: 100,
      output_tokens: 10,
      cache_read_input_tokens: 0,
      cache_creation_input_tokens: 0,
      iterations: [
        { type: 'message', input_tokens: 100, output_tokens: 5 },
        { type: 'fallback_message', input_tokens: 100, output_tokens: 10 },
        { type: 'compaction', input_tokens: 9999, output_tokens: 9999 },
      ],
    } as unknown as Usage;
    expect(tokensOf(usage)).toEqual({ input: 200, output: 15, cacheRead: 0, cacheWrite: 0 });
  });
});

describe('UsageTracker', () => {
  it('keeps running totals from the stream, not increments', () => {
    const tracker = new UsageTracker();
    expect(tracker.tokens()).toBeNull();
    tracker.observe({
      type: 'message_start',
      message: { usage: { input_tokens: 500, output_tokens: 1 } },
    } as unknown as Anthropic.Beta.Messages.BetaRawMessageStreamEvent);
    for (const output of [10, 30]) {
      tracker.observe({
        type: 'message_delta',
        usage: { output_tokens: output, input_tokens: null },
      } as unknown as Anthropic.Beta.Messages.BetaRawMessageStreamEvent);
    }
    expect(tracker.tokens()).toEqual({ input: 500, output: 30, cacheRead: 0, cacheWrite: 0 });
  });
});

describe('daily token counters', () => {
  it('adds to the workspace and the overall count', async () => {
    await addTokensToday('ws-a', 100, NOON);
    await addTokensToday('ws-a', 50, NOON);
    await addTokensToday('ws-b', 25, NOON);

    expect(await tokensUsedToday('ws-a', NOON)).toEqual({ workspace: 150, total: 175 });
    expect(await tokensUsedToday('ws-b', NOON)).toEqual({ workspace: 25, total: 175 });
  });

  it('starts again the next UTC day', async () => {
    await addTokensToday('ws-a', 100, NOON);
    const nextDay = new Date('2026-12-23T00:00:01Z');
    expect(await tokensUsedToday('ws-a', nextDay)).toEqual({ workspace: 0, total: 0 });
  });

  it('keeps today when old rate limits are pruned', async () => {
    await addTokensToday('ws-a', 100, new Date('2026-12-20T12:00:00Z'));
    await addTokensToday('ws-a', 40, NOON);
    await pruneRateLimits(NOON);
    expect(await tokensUsedToday('ws-a', NOON)).toEqual({ workspace: 40, total: 40 });
    expect(await prisma.rateLimitBucket.count()).toBe(2);
  });
});

describe('workspaceBudget', () => {
  const limits = { perWorkspace: 100, total: 150 };
  const budgetFor = (workspaceId: string) => workspaceBudget(workspaceId, limits, () => NOON);

  it('allows a workspace under both limits', async () => {
    await addTokensToday('ws-a', 99, NOON);
    expect(await budgetFor('ws-a').limitReached()).toBeNull();
  });

  it('stops a workspace at its own limit, but not the others', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await addTokensToday('ws-a', 100, NOON);
    expect(await budgetFor('ws-a').limitReached()).toBe('workspace');
    expect(await budgetFor('ws-b').limitReached()).toBeNull();
  });

  it('stops every workspace at the overall limit', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await addTokensToday('ws-a', 80, NOON);
    await addTokensToday('ws-b', 70, NOON);
    expect(await budgetFor('ws-c').limitReached()).toBe('total');
  });

  it('records usage and logs only ids and numbers', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    await budgetFor('ws-a').record({
      round: 0,
      outcome: 'complete',
      model: 'claude-opus-5-5',
      tokens: { input: 40, output: 10, cacheRead: 5, cacheWrite: 0 },
    });

    expect(await tokensUsedToday('ws-a', NOON)).toEqual({ workspace: 55, total: 55 });
    const logged = JSON.parse(info.mock.calls[0][0] as string);
    expect(logged).toEqual({
      event: 'assistant.usage',
      workspaceId: 'ws-a',
      round: 0,
      outcome: 'complete',
      model: 'claude-opus-5-5',
      inputTokens: 40,
      outputTokens: 10,
      cacheReadTokens: 5,
      cacheWriteTokens: 0,
      tokens: 55,
      workspaceTokensToday: 55,
      totalTokensToday: 55,
    });
  });

  it('does not throw when the count cannot be saved', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(new Error('database down'));

    await expect(
      budgetFor('ws-a').record({ round: 0, outcome: 'failed', model: 'm', tokens: tokens(10) }),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
  });
});
