import { MIN_PASSWORD_LENGTH } from '@/lib/auth-policy';
import { HOME_PATH } from '@/lib/paths';

export const NEXT_PARAM = 'next';
export const STRENGTH_STEPS = 4;

const STRENGTH_LABELS = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
const LONG_PASSWORD = 14;
const CHARACTER_KINDS = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/];

export function passwordStrength(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { score: 0, label: STRENGTH_LABELS[0] };
  }
  const kinds = CHARACTER_KINDS.filter((kind) => kind.test(password)).length;
  const lengthBonus = password.length >= LONG_PASSWORD ? 1 : 0;
  const score = Math.min(STRENGTH_STEPS, Math.max(1, kinds - 1 + lengthBonus));
  return { score, label: STRENGTH_LABELS[score] };
}

const REFERENCE_ORIGIN = 'https://sakan.invalid';
// Browsers drop tabs and newlines and read "\" as "/", so "/\t/evil.com" would leave the site.
const UNSAFE_CHARACTERS = /[\\\u0000-\u001f\u007f]/;

/** Only a path on this site; anything else goes home. */
export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || UNSAFE_CHARACTERS.test(value)) {
    return HOME_PATH;
  }
  try {
    const url = new URL(value, REFERENCE_ORIGIN);
    return url.origin === REFERENCE_ORIGIN ? `${url.pathname}${url.search}${url.hash}` : HOME_PATH;
  } catch {
    return HOME_PATH;
  }
}
