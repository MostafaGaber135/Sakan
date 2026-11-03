'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Button } from './button';

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  showClose?: boolean;
  size?: ModalSize;
};

type ModalSize = 'md' | 'lg';

const SIZE_CLASSES: Record<ModalSize, string> = {
  md: 'sm:w-120',
  lg: 'sm:w-220',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  footer,
  children,
  showClose = true,
  size = 'md',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      className={cx(
        'm-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-0 text-text shadow-3 backdrop:bg-overlay sm:m-auto sm:max-w-[calc(100%-48px)] sm:rounded-lg sm:border',
        SIZE_CLASSES[size],
      )}
    >
      <div
        aria-hidden
        className="mx-auto mt-2 mb-1 h-1 w-9 rounded-sm bg-border-strong sm:hidden"
      />
      <header className="flex items-start gap-3 px-6 pt-5 pb-1">
        <div className="min-w-0 flex-1">
          <h2 className="text-h2">{title}</h2>
          {description && <p className="mt-1 text-sm text-text-3">{description}</p>}
        </div>
        {showClose && (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={X}
            aria-label="Close"
            onClick={onClose}
          />
        )}
      </header>
      {children && <div className="flex flex-col gap-4 px-6 pt-3 pb-5">{children}</div>}
      {footer && (
        <footer className="flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          {footer}
        </footer>
      )}
    </dialog>
  );
}
