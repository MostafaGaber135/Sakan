import { cx } from '@/lib/class-names';
import { formatAmount } from '@/lib/money';
import { AnimatedAmount } from '@/components/motion/animated-amount';

export type MoneyTone = 'auto' | 'neutral' | 'owed' | 'credit';

type MoneyProps = {
  piasters: number;
  tone?: MoneyTone;
  currency?: boolean;
  suffix?: string;
  className?: string;
  animated?: boolean;
};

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

export function Money({
  piasters,
  tone = 'neutral',
  currency = true,
  suffix,
  className,
  animated = false,
}: MoneyProps) {
  const resolved = resolveTone(piasters, tone);
  const shown = tone === 'auto' ? Math.abs(piasters) : piasters;

  // Amounts always read left to right, so a minus sign stays in front in Arabic pages too.
  return (
    <span
      dir="ltr"
      className={cx(
        'inline-block whitespace-nowrap tabular-nums',
        TONE_CLASSES[resolved],
        className,
      )}
    >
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
      {animated ? <AnimatedAmount piasters={shown} /> : formatAmount(shown)}
      {suffix && <span className="ms-1 text-xs font-normal text-text-3">{suffix}</span>}
    </span>
  );
}
