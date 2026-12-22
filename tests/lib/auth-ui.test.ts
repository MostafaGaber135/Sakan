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

  it('keeps the query and hash of an inside path', () => {
    expect(safeNextPath('/workspaces/w1/chat?tab=all#latest')).toBe(
      '/workspaces/w1/chat?tab=all#latest',
    );
  });

  it.each([
    ['a tab that browsers drop', '/\t/evil.test'],
    ['a newline', '/\n/evil.test'],
    ['a backslash later on', '/x/..\\..\\evil.test'],
    ['an encoded double slash after a dot segment', '/./\\evil.test'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['an empty value', ''],
  ])('drops %s', (_, value) => {
    expect(safeNextPath(value)).toBe('/');
  });
});
