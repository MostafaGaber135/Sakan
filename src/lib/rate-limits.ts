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
  verificationEmail: { limit: 3, windowSeconds: SECONDS_PER_HOUR },
  codeCheck: { limit: 10, windowSeconds: TEN_MINUTES },
  invite: { limit: 20, windowSeconds: SECONDS_PER_HOUR },
  upload: { limit: 30, windowSeconds: SECONDS_PER_HOUR },
  maintenanceRequest: { limit: 10, windowSeconds: SECONDS_PER_HOUR },
  maintenanceComment: { limit: 30, windowSeconds: TEN_MINUTES },
  chatMessage: { limit: 60, windowSeconds: SECONDS_PER_MINUTE },
  chatGroup: { limit: 10, windowSeconds: SECONDS_PER_HOUR },
  assistantQuestion: { limit: 30, windowSeconds: SECONDS_PER_HOUR },
  demoSignIn: { limit: 20, windowSeconds: TEN_MINUTES },
} as const satisfies Record<string, RateLimitRule>;

type RateLimitName = keyof typeof RATE_LIMITS;

const KEY_SCOPES: Record<RateLimitName, string> = {
  signInByIp: 'sign-in:ip',
  signInByEmail: 'sign-in:email',
  signUp: 'sign-up:ip',
  passwordResetByIp: 'password-reset:ip',
  passwordResetByEmail: 'password-reset:email',
  passwordCheck: 'password-check:user',
  changeEmail: 'change-email:user',
  verificationEmail: 'verification-email:email',
  codeCheck: 'code-check:email',
  invite: 'invite:user',
  upload: 'upload:user',
  maintenanceRequest: 'maintenance-request:user',
  maintenanceComment: 'maintenance-comment:user',
  chatMessage: 'chat-message:user',
  chatGroup: 'chat-group:user',
  assistantQuestion: 'assistant-question:user',
  demoSignIn: 'demo-sign-in:ip-hash',
};

export function rateLimitCheck(name: RateLimitName, subject: string) {
  return { key: `${KEY_SCOPES[name]}:${subject}`, rule: RATE_LIMITS[name] };
}

export function rateLimitMessage(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / SECONDS_PER_MINUTE));
  return `Too many attempts. Try again in ${pluralize(minutes, 'minute')}.`;
}
