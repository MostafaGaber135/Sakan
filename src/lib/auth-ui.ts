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

export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) {
    return HOME_PATH;
  }
  return value;
}
