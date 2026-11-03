import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';

const PERCENT = 100;

type BarProps = {
  value: number;
  total: number;
  lead?: boolean;
  tone?: 'accent' | 'neutral' | 'warning';
  large?: boolean;
  label?: string;
};

const FILL_CLASSES = {
  accent: 'bg-accent',
  neutral: 'bg-text-3',
  warning: 'bg-warning',
} as const;

// A horizontal share bar; the leading row is drawn in the accent colour.
export function Bar({ value, total, lead = false, tone, large = false, label }: BarProps) {
  const percent = total > 0 ? Math.min(PERCENT, (value / total) * PERCENT) : 0;
  const fill = FILL_CLASSES[tone ?? (lead ? 'accent' : 'neutral')];

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className={cx('overflow-hidden bg-surface-3', large ? 'h-3 rounded-md' : 'h-2 rounded-[4px]')}
    >
      <span
        className={cx('block h-full rounded-[inherit]', fill)}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

type ShareRowProps = {
  label: ReactNode;
  value: number;
  total: number;
  amount: ReactNode;
  share?: ReactNode;
  lead?: boolean;
};

// "Salaries  47%  14,500.00" with its bar underneath, as on the dashboard and polls.
export function ShareRow({ label, value, total, amount, share, lead = false }: ShareRowProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline gap-3 text-base">
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {share !== undefined && <span className="text-text-3 tabular-nums">{share}</span>}
        <span className="w-28 text-end tabular-nums">{amount}</span>
      </div>
      <Bar
        value={value}
        total={total}
        lead={lead}
        label={typeof label === 'string' ? label : undefined}
      />
    </div>
  );
}

export function percentOf(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * PERCENT) : 0;
}
