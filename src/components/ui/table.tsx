import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { cx } from '@/lib/class-names';

export type SortDirection = 'asc' | 'desc';

/**
 * The card around a table. Only the table scrolls sideways; the footer (the count and pages, from
 * Pagination) stays put along the card's bottom edge.
 */
export function TableWrap({
  className,
  children,
  footer,
  ...props
}: ComponentProps<'div'> & { footer?: ReactNode }) {
  return (
    <div
      className={cx(
        'flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-surface',
        className,
      )}
      {...props}
    >
      <div className="overflow-x-auto">{children}</div>
      {footer && <div className="mt-auto">{footer}</div>}
    </div>
  );
}

export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <table className={cx('w-full border-collapse text-base tabular-nums', className)} {...props} />
  );
}

type Align = 'start' | 'end';

type CellProps = { align?: Align; numeric?: boolean };

function alignClass({ align, numeric }: CellProps) {
  return numeric || align === 'end' ? 'text-end whitespace-nowrap' : 'text-start';
}

export function Th({
  align,
  numeric,
  className,
  ...props
}: Omit<ComponentProps<'th'>, 'align'> & CellProps) {
  return (
    <th
      scope="col"
      className={cx(
        'border-b border-border bg-surface px-4 py-2.5 text-xs font-medium whitespace-nowrap text-text-3',
        alignClass({ align, numeric }),
        className,
      )}
      {...props}
    />
  );
}

export function Td({
  align,
  numeric,
  className,
  ...props
}: Omit<ComponentProps<'td'>, 'align'> & CellProps) {
  return (
    <td
      className={cx(
        'border-b border-border px-4 py-2.75 align-middle group-last/row:border-b-0',
        alignClass({ align, numeric }),
        className,
      )}
      {...props}
    />
  );
}

export function trClasses(selected: boolean, className?: string) {
  return cx(
    'group/row',
    selected
      ? '[&>td]:bg-accent-subtle'
      : 'hover:[&>td]:bg-[color-mix(in_srgb,var(--surface-2)_60%,var(--surface))]',
    className,
  );
}

export function Tr({
  selected = false,
  className,
  ...props
}: ComponentProps<'tr'> & { selected?: boolean }) {
  return (
    <tr
      aria-selected={selected || undefined}
      className={trClasses(selected, className)}
      {...props}
    />
  );
}

export function TotalRow({ children }: { children: ReactNode }) {
  return (
    <tfoot>
      <tr className="[&>td]:border-t [&>td]:border-b-0 [&>td]:border-border-strong [&>td]:bg-surface-2 [&>td]:font-semibold">
        {children}
      </tr>
    </tfoot>
  );
}

type SortHeaderProps = {
  label: ReactNode;
  href: string;
  direction?: SortDirection;
  align?: Align;
};

const SORT_LOOK = {
  asc: { icon: ArrowUp, ariaSort: 'ascending' },
  desc: { icon: ArrowDown, ariaSort: 'descending' },
  none: { icon: ChevronsUpDown, ariaSort: 'none' },
} as const;

export function SortHeader({ label, href, direction, align }: SortHeaderProps) {
  const { icon: Icon, ariaSort } = SORT_LOOK[direction ?? 'none'];

  return (
    <Th align={align} aria-sort={ariaSort}>
      <Link
        href={href}
        prefetch={false}
        scroll={false}
        className={cx(
          'inline-flex items-center gap-1 no-underline',
          direction ? 'text-text' : 'text-text-3',
        )}
      >
        {label}
        <Icon size={16} strokeWidth={2} aria-hidden className={direction ? '' : 'opacity-55'} />
      </Link>
    </Th>
  );
}

export function TableFooter({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-text-3">
      {children}
    </div>
  );
}
