// Checks that a cron request carries the shared CRON_SECRET bearer token.
// Call `isAuthorizedCron` first in every cron route; it compares in constant time.
import 'server-only';
import { timingSafeEqual } from 'node:crypto';

export function isAuthorizedCron(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return false;
  }

  const received = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);

  return received.length === expected.length && timingSafeEqual(received, expected);
}
