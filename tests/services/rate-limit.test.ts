import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { consumeRateLimit, pruneRateLimits } from '@/server/rate-limit';
import { rateLimitMessage } from '@/lib/rate-limits';
import { resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

const RULE = { limit: 3, windowSeconds: 600 };
const NOW = new Date('2026-11-01T10:00:00.000Z');

function at(secondsLater: number) {
  return new Date(NOW.getTime() + secondsLater * 1000);
}

describe('consumeRateLimit', () => {
  it('allows attempts up to the limit and refuses the next one', async () => {
    const results = [];
    for (let attempt = 0; attempt < 4; attempt += 1) {
      results.push(await consumeRateLimit('sign-in:ip:1.2.3.4', RULE, at(attempt)));
    }

    expect(results.map((result) => result.allowed)).toEqual([true, true, true, false]);
    expect(results[3].retryAfterSeconds).toBe(600 - 3);
  });

  it('starts counting again after the window ends', async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await consumeRateLimit('sign-in:ip:1.2.3.4', RULE, at(attempt));
    }

    const result = await consumeRateLimit('sign-in:ip:1.2.3.4', RULE, at(601));

    expect(result.allowed).toBe(true);
  });

  it('counts every key on its own', async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await consumeRateLimit('sign-in:ip:1.2.3.4', RULE, at(attempt));
    }

    const result = await consumeRateLimit('sign-in:ip:5.6.7.8', RULE, at(5));

    expect(result.allowed).toBe(true);
  });

  it('never lets more than the limit through when attempts arrive at the same time', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => consumeRateLimit('sign-in:ip:1.2.3.4', RULE, NOW)),
    );

    expect(results.filter((result) => result.allowed)).toHaveLength(3);
  });
});

describe('pruneRateLimits', () => {
  it('removes buckets older than a day only', async () => {
    await consumeRateLimit('old', RULE, at(0));
    await consumeRateLimit('recent', RULE, at(23 * 60 * 60));

    const removed = await pruneRateLimits(at(24 * 60 * 60 + 1));

    expect(removed).toBe(1);
    const keys = (await prisma.rateLimitBucket.findMany()).map((bucket) => bucket.key);
    expect(keys).toEqual(['recent']);
  });
});

describe('rateLimitMessage', () => {
  it('tells the user how long to wait in minutes', () => {
    expect(rateLimitMessage(30)).toBe('Too many attempts. Try again in 1 minute.');
    expect(rateLimitMessage(597)).toBe('Too many attempts. Try again in 10 minutes.');
  });
});
