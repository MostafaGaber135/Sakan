'use client';

import type { ComponentProps } from 'react';
import * as m from 'motion/react-m';
import { DURATION, EASE } from '@/lib/motion';
import { useMountedAfterHydration } from './hydration';

const START = { opacity: 0, y: -4, scale: 0.98 };
const ENTER = { duration: DURATION.base, ease: EASE.enter };

type AppearProps = Omit<
  ComponentProps<'div'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
>;

export function Appear(props: AppearProps) {
  const afterHydration = useMountedAfterHydration();
  return (
    <m.div
      initial={afterHydration ? START : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={ENTER}
      style={{ originY: 0 }}
      {...props}
    />
  );
}
