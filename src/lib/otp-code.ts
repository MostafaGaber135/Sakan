import { OTP_LENGTH } from '@/lib/auth-policy';

const ARABIC_INDIC_ZERO = 0x0660;
const PERSIAN_ZERO = 0x06f0;
const EASTERN_DIGITS = /[٠-٩۰-۹]/g;
const NON_DIGITS = /\D/g;

function toLatinDigit(digit: string) {
  const code = digit.charCodeAt(0);
  const zero = code >= PERSIAN_ZERO ? PERSIAN_ZERO : ARABIC_INDIC_ZERO;
  return String(code - zero);
}

/** An Arabic keyboard types ٠-٩, and a pasted code may carry spaces; keep only the digits. */
export function normalizeOtpCode(raw: string) {
  return raw.replace(EASTERN_DIGITS, toLatinDigit).replace(NON_DIGITS, '').slice(0, OTP_LENGTH);
}
