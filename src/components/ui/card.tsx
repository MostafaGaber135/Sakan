import type { ComponentProps, ReactNode } from 'react';
import { cx } from '@/lib/class-names';

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cx('min-w-0 rounded-md border border-border bg-surface', className)}
      {...props}
    />
  );
}

type CardHeaderProps = {
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
};

export function CardHeader({ title, aside, className }: CardHeaderProps) {
  return (
    <header
      className={cx(
        'flex min-h-14 items-center justify-between gap-3 border-b border-border px-5 py-3.5',
        className,
      )}
    >
      <h2 className="text-h3">{title}</h2>
      {aside && <div className="text-xs text-text-3">{aside}</div>}
    </header>
  );
}

export function CardBody({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cx('p-5', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<'footer'>) {
  return (
    <footer
      className={cx('flex items-center gap-2 border-t border-border px-5 py-3', className)}
      {...props}
    />
  );
}

// A row inside a card list: 56px tall, divided by a border.
export function ListRow({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      className={cx(
        'flex min-h-14 items-center gap-3 border-b border-border px-5 py-3 last:border-b-0',
        className,
      )}
      {...props}
    />
  );
}
