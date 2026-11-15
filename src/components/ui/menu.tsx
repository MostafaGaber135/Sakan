'use client';

import Link from 'next/link';
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { placeFloating } from '@/lib/floating-position';
import { useDismiss } from './use-dismiss';

type MenuProps = {
  trigger: (props: {
    'aria-expanded': boolean;
    'aria-controls': string;
    'aria-haspopup': 'menu';
    onClick: () => void;
  }) => ReactNode;
  align?: 'start' | 'end';
  /** For menus inside a scrolling area, which would otherwise cut them off. */
  floating?: boolean;
  className?: string;
  children: ReactNode;
};

const PANEL_CLASSES = 'min-w-55 flex-col rounded-md border border-border bg-surface p-1 shadow-2';

type FloatingPanelProps = {
  id: string;
  anchorRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  align: 'start' | 'end';
  onClose: () => void;
  children: ReactNode;
};

/**
 * Drawn on top of the page, next to its button and kept on screen, so a scrolling list
 * around the button cannot cut it off. Scrolling or resizing closes it.
 */
function FloatingPanel({ id, anchorRef, panelRef, align, onClose, children }: FloatingPanelProps) {
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel) {
      return;
    }
    const direction = getComputedStyle(anchor).direction === 'rtl' ? 'rtl' : 'ltr';
    const { left, top } = placeFloating(
      anchor.getBoundingClientRect(),
      { width: panel.offsetWidth, height: panel.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      align,
      direction,
    );
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.visibility = 'visible';

    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onClose, true);
    return () => {
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onClose, true);
    };
  }, [anchorRef, panelRef, align, onClose]);

  return createPortal(
    <div
      ref={panelRef}
      id={id}
      role="menu"
      onClick={onClose}
      className={cx(PANEL_CLASSES, 'invisible fixed z-50 flex')}
    >
      {children}
    </div>,
    document.body,
  );
}

export function Menu({
  trigger,
  align = 'start',
  floating = false,
  className,
  children,
}: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, rootRef, panelRef);

  return (
    <div ref={rootRef} className="relative">
      {trigger({
        'aria-expanded': open,
        'aria-controls': menuId,
        'aria-haspopup': 'menu',
        onClick: () => setOpen((value) => !value),
      })}
      {floating ? (
        open && (
          <FloatingPanel
            id={menuId}
            anchorRef={rootRef}
            panelRef={panelRef}
            align={align}
            onClose={close}
          >
            {children}
          </FloatingPanel>
        )
      ) : (
        <div
          id={menuId}
          role="menu"
          hidden={!open}
          onClick={() => setOpen(false)}
          className={cx(
            PANEL_CLASSES,
            'absolute top-[calc(100%+6px)] z-30',
            open ? 'flex' : 'hidden',
            align === 'end' ? 'inset-e-0' : 'inset-s-0',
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
