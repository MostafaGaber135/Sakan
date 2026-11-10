'use client';

import { useCallback, useId, useRef, useState } from 'react';
import { SmilePlus } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { useDismiss } from './use-dismiss';

type EmojiPickerProps = {
  emojis: readonly string[];
  label: string;
  onPick: (emoji: string) => void;
  align?: 'start' | 'end';
  /** Which side of the button the panel opens on. */
  side?: 'above' | 'below';
  columns?: 6 | 8;
  className?: string;
};

const COLUMN_CLASSES = { 6: 'grid-cols-6', 8: 'grid-cols-8' } as const;

export function EmojiPicker({
  emojis,
  label,
  onPick,
  align = 'start',
  side = 'below',
  columns = 8,
  className,
}: EmojiPickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, rootRef);

  function pick(emoji: string) {
    onPick(emoji);
    close();
  }

  return (
    <div ref={rootRef} className={cx('relative', className)}>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="grid size-8 place-items-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text"
      >
        <SmilePlus size={16} strokeWidth={1.75} aria-hidden />
      </button>
      <div
        id={panelId}
        role="group"
        aria-label={label}
        hidden={!open}
        className={cx(
          'absolute z-30 w-max gap-0.5 rounded-md border border-border bg-surface p-1.5 shadow-2',
          open ? 'grid' : 'hidden',
          COLUMN_CLASSES[columns],
          side === 'above' ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]',
          align === 'end' ? 'inset-e-0' : 'inset-s-0',
        )}
      >
        {emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => pick(emoji)}
            className="grid size-8 place-items-center rounded-sm text-lg hover:bg-surface-2"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
