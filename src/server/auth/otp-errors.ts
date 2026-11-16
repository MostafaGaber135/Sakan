import type { APIError } from 'better-auth/api';

const WRONG_CODE = 'That code is not right. Check the latest email and try again.';
const DEAD_CODE = 'This code no longer works. Ask for a new one.';

/** The plugin's error codes for a code that expired or ran out of tries. */
const DEAD_CODE_ERRORS = new Set(['OTP_EXPIRED', 'TOO_MANY_ATTEMPTS']);

/** The plugin only says this after a right code, so naming it reveals nothing new. */
const EMAIL_TAKEN = 'Email already in use';

export function codeErrorMessage(error: APIError) {
  return DEAD_CODE_ERRORS.has(String(error.body?.code)) ? DEAD_CODE : WRONG_CODE;
}

export function changeEmailErrorMessage(error: APIError) {
  return error.message === EMAIL_TAKEN
    ? 'Another account already uses this email.'
    : codeErrorMessage(error);
}
