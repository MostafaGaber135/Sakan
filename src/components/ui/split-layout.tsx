import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';

/** Where the aside moves beside the main column; below that it follows it. */
type Breakpoint = 'xl' | '2xl';

const COLUMNS: Record<Breakpoint, string> = {
  xl: 'xl:grid-cols-[minmax(0,1fr)_380px]',
  '2xl': '2xl:grid-cols-[minmax(0,1fr)_380px]',
};

// Side by side, the heading takes the first row alone, so the main column's first card and the
// aside start on the same line.
const MAIN: Record<Breakpoint, string> = {
  xl: 'xl:col-start-1 xl:row-start-2',
  '2xl': '2xl:col-start-1 2xl:row-start-2',
};

const ASIDE: Record<Breakpoint, { withHeading: string; alone: string }> = {
  xl: { withHeading: 'xl:col-start-2 xl:row-start-2 xl:mt-0', alone: 'xl:col-start-2 xl:mt-0' },
  '2xl': {
    withHeading: '2xl:col-start-2 2xl:row-start-2 2xl:mt-0',
    alone: '2xl:col-start-2 2xl:mt-0',
  },
};

type SplitLayoutProps = {
  /** The main column's heading row (a title, filters); it never pushes the aside down. */
  heading?: ReactNode;
  /** A form or summary beside the main column; it keeps its own height. */
  aside?: ReactNode;
  sideBySideFrom?: Breakpoint;
  children: ReactNode;
};

export function SplitLayout({ heading, aside, sideBySideFrom = 'xl', children }: SplitLayoutProps) {
  const at = sideBySideFrom;
  const hasAside = Boolean(aside);
  const hasHeading = Boolean(heading);
  return (
    <div className={cx('grid items-start gap-x-6 gap-y-3', hasAside && COLUMNS[at])}>
      {heading && <div className="min-w-0">{heading}</div>}
      <div className={cx('flex min-w-0 flex-col gap-6', hasHeading && hasAside && MAIN[at])}>
        {children}
      </div>
      {hasAside && (
        <div className={cx('mt-3 min-w-0', heading ? ASIDE[at].withHeading : ASIDE[at].alone)}>
          {aside}
        </div>
      )}
    </div>
  );
}
