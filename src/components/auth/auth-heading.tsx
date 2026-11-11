import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';

type AuthHeadingProps = {
  title: ReactNode;
  description?: ReactNode;
  icon?: LucideIcon;
  iconTone?: 'neutral' | 'warning';
};

export function AuthHeading({
  title,
  description,
  icon: Icon,
  iconTone = 'neutral',
}: AuthHeadingProps) {
  return (
    <div className="flex flex-col gap-1.5">
      {Icon && (
        <span
          className={cx(
            'mb-3.5 grid size-10 place-items-center rounded-[10px] border border-border bg-surface shadow-1',
            iconTone === 'warning' ? 'text-warning-text' : 'text-text-3',
          )}
        >
          <Icon size={18} strokeWidth={1.75} aria-hidden />
        </span>
      )}
      <h1 className="text-h1">{title}</h1>
      {description && <p className="text-text-2">{description}</p>}
    </div>
  );
}
