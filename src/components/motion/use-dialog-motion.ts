'use client';

import { useEffect, type RefObject } from 'react';
import { animate, useMotionValue, useReducedMotion, type MotionValue } from 'motion/react';
import { DIALOG_START_SCALE, ENTER, EXIT, SPRING } from '@/lib/motion';

const SHEET_QUERY = '(max-width: 639px)';
const CLOSING_ATTRIBUTE = 'data-closing';

type DialogValues = {
  y: MotionValue<number>;
  opacity: MotionValue<number>;
  scale: MotionValue<number>;
};

function isSheet() {
  return window.matchMedia(SHEET_QUERY).matches;
}

function enter(dialog: HTMLDialogElement, values: DialogValues, reduced: boolean) {
  if (reduced) {
    values.y.set(0);
    values.scale.set(1);
    values.opacity.set(0);
    return [animate(values.opacity, 1, ENTER)];
  }
  if (isSheet()) {
    values.opacity.set(1);
    values.scale.set(1);
    values.y.set(dialog.offsetHeight);
    return [animate(values.y, 0, SPRING.soft)];
  }
  values.y.set(0);
  values.opacity.set(0);
  values.scale.set(DIALOG_START_SCALE);
  return [animate(values.opacity, 1, ENTER), animate(values.scale, 1, ENTER)];
}

function leave(dialog: HTMLDialogElement, values: DialogValues, reduced: boolean) {
  if (reduced) {
    return [animate(values.opacity, 0, EXIT)];
  }
  if (isSheet()) {
    return [animate(values.y, dialog.offsetHeight, EXIT)];
  }
  return [animate(values.opacity, 0, EXIT), animate(values.scale, DIALOG_START_SCALE, EXIT)];
}

export function useDialogMotion(dialogRef: RefObject<HTMLDialogElement | null>, open: boolean) {
  const reduced = Boolean(useReducedMotion());
  const y = useMotionValue(0);
  const opacity = useMotionValue(1);
  const scale = useMotionValue(1);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    const values = { y, opacity, scale };
    if (open && !dialog.open) {
      dialog.removeAttribute(CLOSING_ATTRIBUTE);
      dialog.showModal();
      const controls = enter(dialog, values, reduced);
      return () => controls.forEach((control) => control.stop());
    }
    if (!open && dialog.open) {
      let cancelled = false;
      dialog.setAttribute(CLOSING_ATTRIBUTE, '');
      const controls = leave(dialog, values, reduced);
      Promise.all(controls).then(() => {
        if (!cancelled) {
          dialog.close();
          dialog.removeAttribute(CLOSING_ATTRIBUTE);
        }
      });
      return () => {
        cancelled = true;
        dialog.removeAttribute(CLOSING_ATTRIBUTE);
        controls.forEach((control) => control.stop());
      };
    }
  }, [dialogRef, open, reduced, y, opacity, scale]);

  return { y, opacity, scale };
}
