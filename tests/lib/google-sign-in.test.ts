import { describe, expect, it } from 'vitest';
import { googleSignInProblem } from '@/lib/google-sign-in';

describe('googleSignInProblem', () => {
  it('says nothing without an error', () => {
    expect(googleSignInProblem(null)).toBeNull();
    expect(googleSignInProblem('')).toBeNull();
  });

  it('calls closing the Google screen a cancellation', () => {
    expect(googleSignInProblem('access_denied')).toBe('cancelled');
  });

  it('explains an email Google has not verified', () => {
    expect(googleSignInProblem('google_email_not_verified')).toBe('unverified');
  });

  it.each(['state_mismatch', 'invalid_code', 'account_not_linked', 'rate_limited', 'anything'])(
    'calls %s a failed sign-in',
    (code) => {
      expect(googleSignInProblem(code)).toBe('failed');
    },
  );
});
