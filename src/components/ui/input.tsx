import type { ComponentProps, ReactNode } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { cx } from '@/lib/class-names';

type Invalid = { invalid?: boolean };

const CONTROL_BASE =
  'w-full rounded-sm border bg-surface text-lg text-text transition-[border-color,box-shadow] duration-100 placeholder:text-text-3 sm:text-base';

const CONTROL_STATES =
  'hover:border-text-3 focus:border-accent focus:shadow-[0_0_0_3px_var(--ring)] focus:outline-none disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-2 disabled:text-text-3';

const READ_ONLY = 'read-only:bg-surface-2';

function controlClasses(invalid?: boolean) {
  return cx(
    CONTROL_BASE,
    CONTROL_STATES,
    invalid
      ? 'border-danger focus:border-danger focus:shadow-[0_0_0_3px_var(--ring-danger)] hover:border-danger'
      : 'border-border-strong',
  );
}

export function Input({ invalid, className, ...props }: ComponentProps<'input'> & Invalid) {
  return (
    <input
      className={cx(controlClasses(invalid), READ_ONLY, 'h-11 px-3 sm:h-9', className)}
      {...props}
    />
  );
}

export function Textarea({ invalid, className, ...props }: ComponentProps<'textarea'> & Invalid) {
  return (
    <textarea
      className={cx(
        controlClasses(invalid),
        READ_ONLY,
        // Grows with the text up to a limit, instead of a drag handle that can break the layout.
        'block field-sizing-content max-h-72 min-h-24 resize-none overflow-y-auto px-3 py-2',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ invalid, className, ...props }: ComponentProps<'select'> & Invalid) {
  return (
    <span className="relative block">
      <select
        className={cx(
          controlClasses(invalid),
          'h-11 cursor-pointer appearance-none ps-3 pe-9 sm:h-9',
          className,
        )}
        {...props}
      />
      <ChevronDown
        size={16}
        strokeWidth={1.75}
        aria-hidden
        className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-text-3"
      />
    </span>
  );
}

export function SearchInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <span className={cx('relative block', className)}>
      <Search
        size={16}
        strokeWidth={1.75}
        aria-hidden
        className="pointer-events-none absolute start-[11px] top-1/2 -translate-y-1/2 text-text-3"
      />
      <input
        type="search"
        className={cx(controlClasses(), 'h-11 ps-[34px] pe-3 sm:h-9')}
        {...props}
      />
    </span>
  );
}

type InputGroupProps = ComponentProps<'input'> &
  Invalid & {
    prefix?: ReactNode;
    suffix?: ReactNode;
  };

export function InputGroup({ prefix, suffix, invalid, className, ...props }: InputGroupProps) {
  return (
    <span
      className={cx(
        'flex h-11 items-center overflow-hidden rounded-sm border bg-surface focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring)] sm:h-9',
        invalid ? 'border-danger' : 'border-border-strong',
        className,
      )}
    >
      {prefix && <Affix>{prefix}</Affix>}
      <input
        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-lg tabular-nums outline-none focus:shadow-none sm:text-base"
        {...props}
      />
      {suffix && <Affix end>{suffix}</Affix>}
    </span>
  );
}

function Affix({ end = false, children }: { end?: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        'flex items-center self-stretch border-border bg-surface-2 px-3 text-base whitespace-nowrap text-text-3',
        end ? 'border-s' : 'border-e',
      )}
    >
      {children}
    </span>
  );
}
