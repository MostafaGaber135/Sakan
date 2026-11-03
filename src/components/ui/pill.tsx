import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';

export type PillTone =
  'neutral' | 'success' | 'danger' | 'warning' | 'info' | 'accent' | 'outline' | 'solid';

const TONE_CLASSES: Record<PillTone, string> = {
  neutral: 'border-transparent bg-surface-2 text-text-2',
  success: 'border-transparent bg-success-subtle text-success-text',
  danger: 'border-transparent bg-danger-subtle text-danger-text',
  warning: 'border-transparent bg-warning-subtle text-warning-text',
  info: 'border-transparent bg-info-subtle text-info-text',
  accent: 'border-transparent bg-accent-subtle text-accent-text',
  outline: 'border-border-strong bg-transparent text-text-2',
  solid: 'border-transparent bg-text text-bg',
};

type PillProps = {
  tone?: PillTone;
  dot?: boolean;
  icon?: LucideIcon;
  className?: string;
  children: ReactNode;
};

export function Pill({
  tone = 'neutral',
  dot = false,
  icon: Icon,
  className,
  children,
}: PillProps) {
  return (
    <span
      className={cx(
        'inline-flex h-5.5 items-center gap-1.5 rounded-full border px-2 text-xs font-medium whitespace-nowrap',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {dot && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />}
      {Icon && <Icon size={12} strokeWidth={1.75} aria-hidden />}
      {children}
    </span>
  );
}

export function Badge({ icon: Icon, children }: { icon?: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-[4px] bg-accent-subtle px-1.5 text-2xs font-semibold tracking-[0.02em] text-accent-text uppercase">
      {Icon && <Icon size={12} strokeWidth={1.75} aria-hidden />}
      {children}
    </span>
  );
}
