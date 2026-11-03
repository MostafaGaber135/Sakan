import Link from 'next/link';
import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';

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

// Tabs switch between views of one object.
export function Tabs({ items, label }: { items: NavOption[]; label: string }) {
  return (
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-border">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={cx(
            '-mb-px inline-flex h-10 items-center gap-2 border-b-2 px-2.5 text-base font-medium whitespace-nowrap no-underline',
            item.active
              ? 'border-text text-text'
              : 'border-transparent text-text-3 hover:text-text',
          )}
        >
          {item.label}
          <Count value={item.count} />
        </Link>
      ))}
    </nav>
  );
}

const SEGMENT_CLASSES =
  'inline-flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-sm font-medium whitespace-nowrap text-text-2 no-underline';

const ACTIVE_SEGMENT_CLASSES = 'bg-surface text-text shadow-1';

// Segmented controls switch a mode of one list.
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
          aria-current={item.active ? 'page' : undefined}
          className={cx(SEGMENT_CLASSES, item.active && ACTIVE_SEGMENT_CLASSES)}
        >
          {item.label}
          <Count value={item.count} />
        </Link>
      ))}
    </nav>
  );
}

type SegmentedChoice<Value extends string> = {
  value: Value;
  label: ReactNode;
};

type SegmentedChoicesProps<Value extends string> = {
  name: string;
  label: string;
  options: SegmentedChoice<Value>[];
  defaultValue: Value;
  onChange?: (value: Value) => void;
  block?: boolean;
};

// The same look as a form field: a radio group that posts its value.
export function SegmentedChoices<Value extends string>({
  name,
  label,
  options,
  defaultValue,
  onChange,
  block = false,
}: SegmentedChoicesProps<Value>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx(
        'gap-0.5 rounded-md border border-border bg-surface-2 p-0.5',
        block ? 'grid auto-cols-fr grid-flow-col' : 'inline-flex',
      )}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cx(
            SEGMENT_CLASSES,
            'cursor-pointer justify-center has-checked:bg-surface has-checked:text-text has-checked:shadow-1 has-focus-visible:shadow-focus',
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            defaultChecked={option.value === defaultValue}
            onChange={() => onChange?.(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}

// Chips filter a list and show counts.
export function FilterChips({ items, label }: { items: NavOption[]; label: string }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={cx(
            'inline-flex h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-sm font-medium whitespace-nowrap no-underline',
            item.active
              ? 'border-text bg-text text-bg'
              : 'border-border-strong bg-surface text-text-2 hover:bg-surface-2',
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className="tabular-nums opacity-70">{item.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
