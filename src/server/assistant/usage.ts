import 'server-only';
import type Anthropic from '@anthropic-ai/sdk';
import { prisma } from '@/server/db';

type Usage = Anthropic.Beta.Messages.BetaUsage;
type StreamEvent = Anthropic.Beta.Messages.BetaRawMessageStreamEvent;

export const DEFAULT_DAILY_TOKENS_PER_WORKSPACE = 200_000;
export const DEFAULT_DAILY_TOKENS_TOTAL = 500_000;

export type AssistantLimits = { perWorkspace: number; total: number };
export type LimitReached = 'workspace' | 'total';
export type RoundOutcome = 'complete' | 'failed' | 'cancelled';

export type TokenCounts = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

/** What runAssistant needs; tests pass in a fake. */
export type AssistantBudget = {
  limitReached(): Promise<LimitReached | null>;
  record(round: {
    round: number;
    outcome: RoundOutcome;
    model: string;
    tokens: TokenCounts;
  }): Promise<void>;
};

function positiveInteger(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function readAssistantLimits(
  env: Record<string, string | undefined> = process.env,
): AssistantLimits {
  return {
    perWorkspace: positiveInteger(
      env.ASSISTANT_DAILY_TOKENS_PER_WORKSPACE,
      DEFAULT_DAILY_TOKENS_PER_WORKSPACE,
    ),
    total: positiveInteger(env.ASSISTANT_DAILY_TOKENS_TOTAL, DEFAULT_DAILY_TOKENS_TOTAL),
  };
}

export function totalTokens(tokens: TokenCounts) {
  return tokens.input + tokens.output + tokens.cacheRead + tokens.cacheWrite;
}

function countsOf(usage: {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
}): TokenCounts {
  return {
    input: usage.input_tokens ?? 0,
    output: usage.output_tokens ?? 0,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    cacheWrite: usage.cache_creation_input_tokens ?? 0,
  };
}

/**
 * The docs do not say whether a model that declined and handed over to the fallback model is in the
 * top-level numbers, so the larger of the two readings is counted. Compaction entries are left out
 * of the sum, as they are not billed as part of this message.
 */
export function tokensOf(
  usage: Pick<
    Usage,
    | 'input_tokens'
    | 'output_tokens'
    | 'cache_read_input_tokens'
    | 'cache_creation_input_tokens'
    | 'iterations'
  >,
): TokenCounts {
  const top = countsOf(usage);
  const sampled = (usage.iterations ?? []).filter(
    (entry) => entry.type === 'message' || entry.type === 'fallback_message',
  );
  if (sampled.length === 0) {
    return top;
  }
  const summed = sampled.map(countsOf).reduce((sum, next) => ({
    input: sum.input + next.input,
    output: sum.output + next.output,
    cacheRead: sum.cacheRead + next.cacheRead,
    cacheWrite: sum.cacheWrite + next.cacheWrite,
  }));
  return totalTokens(summed) > totalTokens(top) ? summed : top;
}

/**
 * Follows the usage numbers as they stream, so a reply that fails or is cancelled halfway still
 * gets counted. `message_delta` numbers are running totals, not increments.
 */
export class UsageTracker {
  private usage: Partial<Usage> | null = null;

  observe(event: StreamEvent) {
    if (event.type === 'message_start') {
      this.usage = { ...event.message.usage };
    } else if (event.type === 'message_delta') {
      const latest = Object.fromEntries(
        Object.entries(event.usage).filter(([, value]) => value !== null && value !== undefined),
      );
      this.usage = { ...this.usage, ...latest };
    }
  }

  finish(usage: Usage) {
    this.usage = usage;
  }

  tokens(): TokenCounts | null {
    return this.usage ? tokensOf(this.usage as Usage) : null;
  }
}

/** Days run on UTC: the counters reset at 02:00 or 03:00 Cairo time. */
function dayOf(now: Date) {
  return now.toISOString().slice(0, 10);
}

function startOfDay(now: Date) {
  return new Date(`${dayOf(now)}T00:00:00.000Z`);
}

export function usageKeys(workspaceId: string, now: Date) {
  const day = dayOf(now);
  return {
    workspace: `assistant-tokens:workspace:${workspaceId}:${day}`,
    total: `assistant-tokens:total:${day}`,
  };
}

/** Stored as RateLimitBucket rows, which the daily prune clears once the day is over. */
export async function tokensUsedToday(workspaceId: string, now = new Date()) {
  const keys = usageKeys(workspaceId, now);
  const rows = await prisma.rateLimitBucket.findMany({
    where: { key: { in: [keys.workspace, keys.total] } },
    select: { key: true, count: true },
  });
  const used = (key: string) => rows.find((row) => row.key === key)?.count ?? 0;
  return { workspace: used(keys.workspace), total: used(keys.total) };
}

export async function addTokensToday(workspaceId: string, tokens: number, now = new Date()) {
  const keys = usageKeys(workspaceId, now);
  const day = startOfDay(now).toISOString();
  const rows = await prisma.$queryRaw<{ key: string; count: number }[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "windowStart")
    VALUES
      (${keys.workspace}, ${tokens}, ${day}::timestamp(3)),
      (${keys.total}, ${tokens}, ${day}::timestamp(3))
    ON CONFLICT ("key") DO UPDATE SET "count" = "RateLimitBucket"."count" + EXCLUDED."count"
    RETURNING "key", "count"
  `;
  const used = (key: string) => rows.find((row) => row.key === key)?.count ?? 0;
  return { workspace: used(keys.workspace), total: used(keys.total) };
}

export function limitReachedFor(
  used: { workspace: number; total: number },
  limits: AssistantLimits,
): LimitReached | null {
  if (used.total >= limits.total) {
    return 'total';
  }
  return used.workspace >= limits.perWorkspace ? 'workspace' : null;
}

/** Only ids and numbers: never message text, names or balances. */
function logUsage(entry: Record<string, string | number>) {
  console.info(JSON.stringify({ event: 'assistant.usage', ...entry }));
}

export function workspaceBudget(
  workspaceId: string,
  limits: AssistantLimits = readAssistantLimits(),
  clock: () => Date = () => new Date(),
): AssistantBudget {
  return {
    async limitReached() {
      const reached = limitReachedFor(await tokensUsedToday(workspaceId, clock()), limits);
      if (reached) {
        console.warn(JSON.stringify({ event: 'assistant.limit', workspaceId, limit: reached }));
      }
      return reached;
    },
    async record({ round, outcome, model, tokens }) {
      const spent = totalTokens(tokens);
      try {
        const today = spent > 0 ? await addTokensToday(workspaceId, spent, clock()) : null;
        logUsage({
          workspaceId,
          round,
          outcome,
          model,
          inputTokens: tokens.input,
          outputTokens: tokens.output,
          cacheReadTokens: tokens.cacheRead,
          cacheWriteTokens: tokens.cacheWrite,
          tokens: spent,
          ...(today && { workspaceTokensToday: today.workspace, totalTokensToday: today.total }),
        });
      } catch (error) {
        // A failed count must not break the answer the member is reading.
        console.error('[assistant] could not record token usage', error);
      }
    },
  };
}
