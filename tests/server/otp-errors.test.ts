import { describe, expect, it } from 'vitest';
import { APIError } from 'better-auth/api';
import { changeEmailErrorMessage, codeErrorMessage } from '@/server/auth/otp-errors';

function apiError(code: string, message = code) {
  return new APIError('BAD_REQUEST', { code, message });
}

describe('codeErrorMessage', () => {
  it('asks for a new code when the old one expired or ran out of tries', () => {
    expect(codeErrorMessage(apiError('OTP_EXPIRED'))).toBe(
      'This code no longer works. Ask for a new one.',
    );
    expect(codeErrorMessage(apiError('TOO_MANY_ATTEMPTS'))).toBe(
      'This code no longer works. Ask for a new one.',
    );
  });

  it('asks to check the code when it is wrong', () => {
    expect(codeErrorMessage(apiError('INVALID_OTP'))).toBe(
      'That code is not right. Check the latest email and try again.',
    );
  });
});

describe('changeEmailErrorMessage', () => {
  it('says when the new email belongs to another account', () => {
    expect(changeEmailErrorMessage(apiError('EMAIL_ALREADY_IN_USE', 'Email already in use'))).toBe(
      'Another account already uses this email.',
    );
  });
});
