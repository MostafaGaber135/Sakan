import { describe, expect, it } from 'vitest';
import { passwordStrength, safeNextPath } from '@/lib/auth-ui';

describe('passwordStrength', () => {
  it('rates short passwords as too short and rewards variety and length', () => {
    expect(passwordStrength('abc')).toEqual({ score: 0, label: 'Too short' });
    expect(passwordStrength('abcdefgh').score).toBe(1);
    expect(passwordStrength('abcdEFGH12').score).toBe(2);
    expect(passwordStrength('abcdEFGH12!?').score).toBe(3);
    expect(passwordStrength('abcdEFGH12!?long')).toEqual({ score: 4, label: 'Strong' });
  });
});

describe('safeNextPath', () => {
  it('keeps paths inside the app and drops everything else', () => {
    expect(safeNextPath('/invitations/abc')).toBe('/invitations/abc');
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('/\\evil.test')).toBe('/');
    expect(safeNextPath(null)).toBe('/');
  });
});
