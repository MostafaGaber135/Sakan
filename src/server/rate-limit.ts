import 'server-only';
import { headers } from 'next/headers';
import { prisma } from '@/server/db';
import { rateLimitMessage, type RateLimitRule } from '@/lib/rate-limits';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

type BucketRow = { count: number; windowStart: Date };

export async function consumeRateLimit(key: string, rule: RateLimitRule, now = new Date()) {
  const current = now.toISOString();
  const expired = new Date(now.getTime() - rule.windowSeconds * 1000).toISOString();

  const [bucket] = await prisma.$queryRaw<BucketRow[]>`
    INSERT INTO "RateLimitBucket" ("key", "count", "windowStart")
    VALUES (${key}, 1, ${current}::timestamp(3))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."windowStart" <= ${expired}::timestamp(3) THEN 1
        ELSE "RateLimitBucket"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimitBucket"."windowStart" <= ${expired}::timestamp(3) THEN ${current}::timestamp(3)
        ELSE "RateLimitBucket"."windowStart"
      END
    RETURNING "count", "windowStart"
  `;

  const allowed = bucket.count <= rule.limit;
  const windowEnds = new Date(bucket.windowStart).getTime() + rule.windowSeconds * 1000;
  return {
    allowed,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((windowEnds - now.getTime()) / 1000)),
  };
}

export async function checkRateLimits(checks: { key: string; rule: RateLimitRule }[]) {
  for (const { key, rule } of checks) {
    const result = await consumeRateLimit(key, rule);
    if (!result.allowed) {
      return rateLimitMessage(result.retryAfterSeconds);
    }
  }
  return null;
}

export async function pruneRateLimits(now = new Date()) {
  const { count } = await prisma.rateLimitBucket.deleteMany({
    where: { windowStart: { lt: new Date(now.getTime() - ONE_DAY_MS) } },
  });
  return count;
}

export async function clientIp() {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || requestHeaders.get('x-real-ip') || 'unknown';
}
