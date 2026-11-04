import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Appear } from '@/components/motion/appear';

export type AlertTone = 'danger' | 'success' | 'warning' | 'info' | 'neutral';

const TONES: Record<AlertTone, { icon: LucideIcon; box: string; iconColor: string }> = {
  neutral: {
    icon: Info,
    box: 'bg-surface border-border',
    iconColor: 'text-text-3',
  },
  danger: {
    icon: AlertCircle,
    box: 'bg-danger-subtle border-[color-mix(in_srgb,var(--danger)_28%,transparent)]',
    iconColor: 'text-danger-text',
  },
  success: {
    icon: CheckCircle2,
    box: 'bg-success-subtle border-[color-mix(in_srgb,var(--success)_28%,transparent)]',
    iconColor: 'text-success-text',
  },
  warning: {
    icon: AlertTriangle,
    box: 'bg-warning-subtle border-[color-mix(in_srgb,var(--warning)_30%,transparent)]',
    iconColor: 'text-warning-text',
  },
  info: {
    icon: Info,
    box: 'bg-info-subtle border-[color-mix(in_srgb,var(--info)_28%,transparent)]',
    iconColor: 'text-info-text',
  },
};

type AlertProps = {
  tone: AlertTone;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
};

export function Alert({ tone, title, body, action, icon, className }: AlertProps) {
  const { icon: DefaultIcon, box, iconColor } = TONES[tone];
  const Icon = icon ?? DefaultIcon;

  return (
    <Appear
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx(
        'flex items-start gap-3 rounded-md border px-3.5 py-3 text-base',
        box,
        className,
      )}
    >
      <Icon size={18} strokeWidth={1.75} aria-hidden className={cx('mt-px shrink-0', iconColor)} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-text">{title}</p>
        {body && <div className="text-text-2">{body}</div>}
      </div>
      {action}
    </Appear>
  );
}
