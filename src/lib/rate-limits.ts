export type RateLimitRule = {
  limit: number;
  windowSeconds: number;
};

const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const RATE_LIMITS = {
  signIn: { limit: 10, windowSeconds: 10 * MINUTE },
  signUp: { limit: 5, windowSeconds: HOUR },
  passwordResetByIp: { limit: 10, windowSeconds: HOUR },
  passwordResetByEmail: { limit: 3, windowSeconds: HOUR },
  passwordCheck: { limit: 5, windowSeconds: 10 * MINUTE },
  changeEmail: { limit: 3, windowSeconds: HOUR },
  invite: { limit: 20, windowSeconds: HOUR },
  upload: { limit: 30, windowSeconds: HOUR },
} as const satisfies Record<string, RateLimitRule>;

export function rateLimitMessage(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / MINUTE));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}
