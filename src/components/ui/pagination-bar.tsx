'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';

type PaginationBarProps = {
  page: number;
  pageCount: number;
  total: number;
  from: number;
  to: number;
  noun: string;
  previousHref: string | null;
  nextHref: string | null;
  className?: string;
};

function PageLink({
  href,
  label,
  icon: Icon,
}: {
  href: string | null;
  label: string;
  icon: LucideIcon;
}) {
  const classes =
    'grid size-9 place-items-center rounded-sm border border-border-strong text-text sm:size-8';
  const icon = <Icon size={16} strokeWidth={1.75} aria-hidden className="icon-flip" />;
  if (!href) {
    return (
      <span aria-disabled className={cx(classes, 'cursor-not-allowed opacity-40')}>
        {icon}
        <span className="sr-only">{label}</span>
      </span>
    );
  }
  return (
    <Link
      href={href}
      prefetch={false}
      scroll={false}
      aria-label={label}
      className={cx(classes, 'hover:bg-surface-2')}
    >
      {icon}
    </Link>
  );
}

export function PaginationBar({
  page,
  pageCount,
  total,
  from,
  to,
  noun,
  previousHref,
  nextHref,
  className,
}: PaginationBarProps) {
  const text = useDictionary().pagination;
  return (
    <nav
      aria-label={text.label}
      className={cx(
        'flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-text-3',
        className,
      )}
    >
      <span>{text.showing(from, to, total, noun)}</span>
      {pageCount > 1 && (
        <span className="flex items-center gap-2">
          <PageLink href={previousHref} label={text.previous} icon={ChevronLeft} />
          <span className="tabular-nums">
            {page} / {pageCount}
          </span>
          <PageLink href={nextHref} label={text.next} icon={ChevronRight} />
        </span>
      )}
    </nav>
  );
}
