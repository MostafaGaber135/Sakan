import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Brand } from '@/components/shell/brand';

export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="flex items-center justify-between px-6 py-5 md:px-8 md:py-6">
        <Brand />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-6 md:items-center">
        <div className="flex w-full max-w-95 flex-col gap-6">{children}</div>
      </main>
      <footer className="px-8 py-5 text-center text-xs text-text-3">
        © {new Date().getFullYear()} Sakan
      </footer>
    </div>
  );
}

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
