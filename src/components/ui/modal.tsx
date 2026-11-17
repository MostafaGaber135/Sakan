'use client';

import { useId, useRef, type ReactNode } from 'react';
import { useDragControls, type PanInfo } from 'motion/react';
import * as m from 'motion/react-m';
import { X } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { SHEET_DISMISS_OFFSET_PX, SHEET_DISMISS_VELOCITY } from '@/lib/motion';
import { useDialogMotion, wasClosedByAnimation } from '@/components/motion/use-dialog-motion';
import { Button } from './button';
import { useDictionary } from '@/components/i18n/locale-provider';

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

const SHEET_DRAG_CONSTRAINTS = { top: 0, bottom: 0 };
const SHEET_DRAG_ELASTIC = { top: 0, bottom: 1 };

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
  const titleId = useId();

  const { y, opacity, scale } = useDialogMotion(dialogRef, open);
  const dragControls = useDragControls();
  const dictionary = useDictionary();

  function onDragEnd(_event: PointerEvent, info: PanInfo) {
    if (info.offset.y > SHEET_DISMISS_OFFSET_PX || info.velocity.y > SHEET_DISMISS_VELOCITY) {
      onClose();
    }
  }

  return (
    <m.dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      style={{ y, opacity, scale }}
      drag="y"
      dragControls={dragControls}
      dragListener={false}
      dragConstraints={SHEET_DRAG_CONSTRAINTS}
      dragElastic={SHEET_DRAG_ELASTIC}
      onDragEnd={onDragEnd}
      // React passes a nested dialog's cancel and close up to this one, so a map opened from a
      // form would close the form with it. Only events aimed at this dialog count.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) {
          return;
        }
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        if (event.target !== event.currentTarget) {
          return;
        }
        // After the closing animation the app closes the dialog itself; by the time that event
        // arrives the person may have opened it again, so it must not close it a second time.
        if (!wasClosedByAnimation(event.currentTarget)) {
          onClose();
        }
      }}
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
        onPointerDown={(event) => dragControls.start(event)}
        className="flex cursor-grab touch-none justify-center pt-2 pb-1 sm:hidden"
      >
        <span className="h-1 w-9 rounded-sm bg-border-strong" />
      </div>
      <header className="flex items-start gap-3 px-6 pt-5 pb-1">
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-h2">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-text-3">{description}</p>}
        </div>
        {showClose && (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={X}
            aria-label={dictionary.ui.close}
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
    </m.dialog>
  );
}
