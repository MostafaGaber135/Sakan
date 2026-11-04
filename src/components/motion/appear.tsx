'use client';

import type { ComponentProps } from 'react';
import * as m from 'motion/react-m';
import { fadeScale } from '@/lib/motion';
import { useMountedAfterHydration } from './hydration';

type AppearProps = Omit<
  ComponentProps<'div'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
>;

export function Appear(props: AppearProps) {
  const afterHydration = useMountedAfterHydration();
  return (
    <m.div
      variants={fadeScale}
      initial={afterHydration ? 'hidden' : false}
      animate="visible"
      style={{ originY: 0 }}
      {...props}
    />
  );
}
