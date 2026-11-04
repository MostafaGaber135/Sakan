'use client';

import type { ComponentProps, ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { DURATION, EASE, EXIT } from '@/lib/motion';

const ENTER = { duration: DURATION.base, ease: EASE.enter };
const LAYOUT = { layout: { duration: DURATION.base, ease: EASE.enter } };

export function MotionList({ children }: { children: ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>;
}

type MotionItemProps = Omit<
  ComponentProps<'article'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
> & { layoutId?: string };

export function MotionArticle({ layoutId, ...props }: MotionItemProps) {
  return (
    <m.article
      layout="position"
      layoutId={layoutId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: ENTER }}
      exit={{ opacity: 0, transition: EXIT }}
      transition={LAYOUT}
      {...props}
    />
  );
}
