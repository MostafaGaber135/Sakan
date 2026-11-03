import Link from 'next/link';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import type { Page } from '@/lib/pagination';

type PaginationProps = {
  page: Pick<Page<unknown>, 'page' | 'pageCount' | 'total' | 'from' | 'to'>;
  hrefFor: (page: number) => string;
  noun?: string;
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
      scroll={false}
      aria-label={label}
      className={cx(classes, 'hover:bg-surface-2')}
    >
      {icon}
    </Link>
  );
}

export function Pagination({ page, hrefFor, noun = 'items', className }: PaginationProps) {
  if (page.total === 0) {
    return null;
  }
  return (
    <nav
      aria-label="Pagination"
      className={cx(
        'flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-text-3',
        className,
      )}
    >
      <span>
        Showing {page.from}–{page.to} of {page.total} {noun}
      </span>
      {page.pageCount > 1 && (
        <span className="flex items-center gap-2">
          <PageLink
            href={page.page > 1 ? hrefFor(page.page - 1) : null}
            label="Previous page"
            icon={ChevronLeft}
          />
          <span className="tabular-nums">
            {page.page} / {page.pageCount}
          </span>
          <PageLink
            href={page.page < page.pageCount ? hrefFor(page.page + 1) : null}
            label="Next page"
            icon={ChevronRight}
          />
        </span>
      )}
    </nav>
  );
}
