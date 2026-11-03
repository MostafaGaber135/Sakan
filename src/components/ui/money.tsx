import { cx } from '@/lib/class-names';
import { formatAmount } from '@/lib/money';

export type MoneyTone = 'auto' | 'neutral' | 'owed' | 'credit';

type MoneyProps = {
  piasters: number;
  tone?: MoneyTone;
  currency?: boolean;
  suffix?: string;
  className?: string;
};

// Balances are stored as owed-positive: above zero is owed, below zero is credit.
function resolveTone(piasters: number, tone: MoneyTone) {
  if (tone !== 'auto') {
    return tone;
  }
  if (piasters > 0) {
    return 'owed';
  }
  return piasters < 0 ? 'credit' : 'neutral';
}

const TONE_CLASSES = {
  neutral: '',
  owed: 'text-danger-text',
  credit: 'text-success-text',
} as const;

// "EGP 3,187.60" with a quieter currency; colour always pairs with a word nearby.
export function Money({
  piasters,
  tone = 'neutral',
  currency = true,
  suffix,
  className,
}: MoneyProps) {
  const resolved = resolveTone(piasters, tone);
  const shown = tone === 'auto' ? Math.abs(piasters) : piasters;

  return (
    <span className={cx('whitespace-nowrap tabular-nums', TONE_CLASSES[resolved], className)}>
      {currency && (
        <span
          className={cx(
            'me-[0.3em] text-[0.86em] font-normal tracking-[0.02em]',
            resolved === 'neutral' ? 'text-text-3' : 'opacity-75',
          )}
        >
          EGP
        </span>
      )}
      {formatAmount(shown)}
      {suffix && <span className="ms-1 text-xs font-normal text-text-3">{suffix}</span>}
    </span>
  );
}
