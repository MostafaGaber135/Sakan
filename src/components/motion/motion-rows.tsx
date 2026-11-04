'use client';

import type { ComponentProps, ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { DURATION, EASE, EXIT } from '@/lib/motion';
import { trClasses } from '@/components/ui/table';

const ROW_ENTER = { duration: DURATION.base, ease: EASE.enter };
const ROW_LAYOUT = { layout: { duration: DURATION.base, ease: EASE.enter } };

export function MotionRows({ children }: { children: ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>;
}

type MotionTrProps = Omit<
  ComponentProps<'tr'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
> & { selected?: boolean };

export function MotionTr({ selected = false, className, ...props }: MotionTrProps) {
  return (
    <m.tr
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ROW_ENTER }}
      exit={{ opacity: 0, transition: EXIT }}
      transition={ROW_LAYOUT}
      aria-selected={selected || undefined}
      className={trClasses(selected, className)}
      {...props}
    />
  );
}
