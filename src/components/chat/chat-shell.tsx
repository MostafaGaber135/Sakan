'use client';

import type { ReactNode } from 'react';
import { useSelectedLayoutSegment } from 'next/navigation';
import { cx } from '@/lib/class-names';

/** Side by side on wide screens; on a phone either the list or the open chat. */
export function ChatShell({ list, children }: { list: ReactNode; children: ReactNode }) {
  const chatOpen = useSelectedLayoutSegment() !== null;

  return (
    <div className="flex h-[calc(100dvh-11rem)] min-h-105 overflow-hidden rounded-lg border border-border bg-surface md:h-[calc(100dvh-16rem)]">
      <aside
        className={cx(
          'w-full flex-col border-border md:flex md:w-80 md:shrink-0 md:border-e',
          chatOpen ? 'hidden' : 'flex',
        )}
      >
        {list}
      </aside>
      <section className={cx('min-w-0 flex-1 flex-col', chatOpen ? 'flex' : 'hidden md:flex')}>
        {children}
      </section>
    </div>
  );
}
