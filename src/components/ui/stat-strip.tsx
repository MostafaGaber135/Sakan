import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';
import { Skeleton } from './skeleton';

export type StatItem = {
  label: ReactNode;
  value: ReactNode;
  meta?: ReactNode;
};

const COLUMNS: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
};

// Stats sit in one bordered strip, not a row of separate cards.
export function StatStrip({ items, loading = false }: { items: StatItem[]; loading?: boolean }) {
  return (
    <dl
      className={cx(
        'grid overflow-hidden rounded-md border border-border bg-surface',
        COLUMNS[items.length] ?? 'sm:grid-cols-4',
      )}
    >
      {items.map((item, index) => (
        <div
          key={index}
          className="flex min-w-0 flex-col gap-1 border-b border-border px-5 py-4 last:border-b-0 sm:border-e sm:border-b-0 sm:last:border-e-0"
        >
          <dt className="text-sm font-medium text-text-3">{item.label}</dt>
          <dd className="text-stat whitespace-nowrap tabular-nums">
            {loading ? <Skeleton className="mt-1 h-6 w-32" /> : item.value}
          </dd>
          {item.meta && <dd className="text-xs text-text-3">{item.meta}</dd>}
        </div>
      ))}
    </dl>
  );
}
