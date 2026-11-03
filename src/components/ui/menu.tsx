'use client';

import Link from 'next/link';
import { useCallback, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { useDismiss } from './use-dismiss';

type MenuProps = {
  trigger: (props: {
    'aria-expanded': boolean;
    'aria-controls': string;
    'aria-haspopup': 'menu';
    onClick: () => void;
  }) => ReactNode;
  align?: 'start' | 'end';
  className?: string;
  children: ReactNode;
};

// A dropdown that closes on Escape, on an outside click and after an item is chosen.
export function Menu({ trigger, align = 'start', className, children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, rootRef);

  return (
    <div ref={rootRef} className="relative">
      {trigger({
        'aria-expanded': open,
        'aria-controls': menuId,
        'aria-haspopup': 'menu',
        onClick: () => setOpen((value) => !value),
      })}
      {open && (
        <div
          id={menuId}
          role="menu"
          onClick={() => setOpen(false)}
          className={cx(
            'absolute top-[calc(100%+6px)] z-30 flex min-w-[220px] flex-col rounded-md border border-border bg-surface p-1 shadow-2',
            align === 'end' ? 'end-0' : 'start-0',
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

const ITEM_CLASSES =
  'flex min-h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-sm border-0 bg-transparent px-2.5 text-start text-base text-text no-underline hover:bg-surface-2';

type ItemLook = { icon?: LucideIcon; danger?: boolean; flip?: boolean };

function ItemIcon({ icon: Icon, danger, flip }: ItemLook) {
  if (!Icon) {
    return null;
  }
  return (
    <Icon
      size={16}
      strokeWidth={1.75}
      aria-hidden
      className={cx('shrink-0', danger ? 'text-danger-text' : 'text-text-3', flip && 'icon-flip')}
    />
  );
}

export function MenuLink({
  icon,
  danger,
  flip,
  className,
  children,
  ...props
}: ComponentProps<typeof Link> & ItemLook) {
  return (
    <Link
      role="menuitem"
      className={cx(ITEM_CLASSES, danger && 'text-danger-text', className)}
      {...props}
    >
      <ItemIcon icon={icon} danger={danger} flip={flip} />
      {children}
    </Link>
  );
}

export function MenuButton({
  icon,
  danger,
  flip,
  className,
  children,
  ...props
}: ComponentProps<'button'> & ItemLook) {
  return (
    <button
      type="button"
      role="menuitem"
      className={cx(ITEM_CLASSES, danger && 'text-danger-text', className)}
      {...props}
    >
      <ItemIcon icon={icon} danger={danger} flip={flip} />
      {children}
    </button>
  );
}

export function MenuSeparator() {
  return <div role="separator" className="-mx-1 my-1 h-px bg-border" />;
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-text-3">{children}</div>;
}
