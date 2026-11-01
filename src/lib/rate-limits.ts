// Rate-limit rules, their bucket keys and the message shown when a limit is hit.
// Build a check with `rateLimitCheck(name, subject)` and pass it to `checkRateLimits` on the server.
import { pluralize } from '@/lib/text';
import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from '@/lib/time';

export type RateLimitRule = {
  limit: number;
  windowSeconds: number;
};

const TEN_MINUTES = 10 * SECONDS_PER_MINUTE;

export const RATE_LIMITS = {
  signInByIp: { limit: 10, windowSeconds: TEN_MINUTES },
  signInByEmail: { limit: 10, windowSeconds: TEN_MINUTES },
  signUp: { limit: 5, windowSeconds: SECONDS_PER_HOUR },
  passwordResetByIp: { limit: 10, windowSeconds: SECONDS_PER_HOUR },
  passwordResetByEmail: { limit: 3, windowSeconds: SECONDS_PER_HOUR },
  passwordCheck: { limit: 5, windowSeconds: TEN_MINUTES },
  changeEmail: { limit: 3, windowSeconds: SECONDS_PER_HOUR },
  invite: { limit: 20, windowSeconds: SECONDS_PER_HOUR },
  upload: { limit: 30, windowSeconds: SECONDS_PER_HOUR },
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitName = keyof typeof RATE_LIMITS;

// Stored bucket keys start with these scopes; changing one resets every live bucket of that kind.
const KEY_SCOPES: Record<RateLimitName, string> = {
  signInByIp: 'sign-in:ip',
  signInByEmail: 'sign-in:email',
  signUp: 'sign-up:ip',
  passwordResetByIp: 'password-reset:ip',
  passwordResetByEmail: 'password-reset:email',
  passwordCheck: 'password-check:user',
  changeEmail: 'change-email:user',
  invite: 'invite:user',
  upload: 'upload:user',
};

export function rateLimitCheck(name: RateLimitName, subject: string) {
  return { key: `${KEY_SCOPES[name]}:${subject}`, rule: RATE_LIMITS[name] };
}

export function rateLimitMessage(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${pluralize(minutes, 'minute')}.`;
}
