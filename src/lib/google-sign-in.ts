export const AUTH_ERROR_PARAM = 'error';

export type GoogleSignInProblem = 'cancelled' | 'unverified' | 'failed';

/** Google sends access_denied when the person closes or cancels its screen. */
const CANCELLED = new Set(['access_denied']);
const UNVERIFIED = new Set(['google_email_not_verified', 'email_not_verified']);

/** Turns the ?error= code Better Auth adds into one of three messages; anything else is a failure. */
export function googleSignInProblem(code: string | null | undefined): GoogleSignInProblem | null {
  if (!code) {
    return null;
  }
  if (CANCELLED.has(code)) {
    return 'cancelled';
  }
  return UNVERIFIED.has(code) ? 'unverified' : 'failed';
}
