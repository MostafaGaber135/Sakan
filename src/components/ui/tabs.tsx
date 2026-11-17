import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';
import { ActiveIndicator } from '@/components/motion/active-indicator';

export { SegmentedChoices } from './segmented-choices';
import { SEGMENT_CLASSES, SEGMENT_PILL_CLASSES } from './segment-styles';

export type NavOption = {
  href: string;
  label: ReactNode;
  active: boolean;
  count?: number;
};

function Count({ value }: { value?: number }) {
  if (value === undefined) {
    return null;
  }
  return <span className="text-xs font-medium text-text-3 tabular-nums">{value}</span>;
}

export function Tabs({ items, label }: { items: NavOption[]; label: string }) {
  return (
    <nav
      aria-label={label}
      className="scrollbar-none flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)]"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          prefetch={false}
          aria-current={item.active ? 'page' : undefined}
          className={cx(
            'relative isolate inline-flex h-10 shrink-0 items-center gap-2 px-2.5 text-base font-medium whitespace-nowrap no-underline transition-colors duration-150',
            item.active ? 'text-text' : 'text-text-3 hover:text-text',
          )}
        >
          {item.active && (
            <ActiveIndicator
              layoutId={`tabs-${label}`}
              className="inset-x-0 bottom-0 h-0.5 bg-text"
            />
          )}
          {item.label}
          <Count value={item.count} />
        </Link>
      ))}
    </nav>
  );
}

const ACTIVE_SEGMENT_CLASSES = 'text-text';

export function SegmentedControl({ items, label }: { items: NavOption[]; label: string }) {
  return (
    <nav
      aria-label={label}
      className="inline-flex gap-0.5 rounded-md border border-border bg-surface-2 p-0.5"
    >
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          prefetch={false}
          aria-current={item.active ? 'page' : undefined}
          className={cx(SEGMENT_CLASSES, item.active && ACTIVE_SEGMENT_CLASSES)}
        >
          {item.active && (
            <ActiveIndicator layoutId={`segment-${label}`} className={SEGMENT_PILL_CLASSES} />
          )}
          {item.label}
          <Count value={item.count} />
        </Link>
      ))}
    </nav>
  );
}

type FilterChipsProps = {
  items: NavOption[];
  label: string;
  /**
   * Two chip rows with the same label need different keys, or their highlight jumps between them.
   */
  layoutKey?: string;
};

export function FilterChips({ items, label, layoutKey = label }: FilterChipsProps) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          prefetch={false}
          aria-current={item.active ? 'page' : undefined}
          className={cx(
            'relative isolate inline-flex h-7.5 items-center gap-1.5 rounded-full border px-2.5 text-sm font-medium whitespace-nowrap no-underline transition-colors duration-150',
            item.active
              ? 'border-text text-bg'
              : 'border-border-strong bg-surface text-text-2 hover:bg-surface-2',
          )}
        >
          {item.active && (
            <ActiveIndicator
              layoutId={`chips-${layoutKey}`}
              className="-inset-px rounded-full bg-text"
            />
          )}
          {item.label}
          {item.count !== undefined && (
            <span className="tabular-nums opacity-70">{item.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
