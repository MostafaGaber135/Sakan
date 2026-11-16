import { describe, expect, it } from 'vitest';
import { normalizeOtpCode } from '@/lib/otp-code';

describe('normalizeOtpCode', () => {
  it('turns Arabic and Persian digits into Latin ones', () => {
    expect(normalizeOtpCode('٤٨٢٩١٣')).toBe('482913');
    expect(normalizeOtpCode('۴۸۲۹۱۳')).toBe('482913');
  });

  it('drops spaces and dashes from a pasted code', () => {
    expect(normalizeOtpCode(' 482-913 ')).toBe('482913');
  });

  it('keeps at most the code length', () => {
    expect(normalizeOtpCode('48291377')).toBe('482913');
  });
});
