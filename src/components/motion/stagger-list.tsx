'use client';

import type { ComponentProps } from 'react';
import * as m from 'motion/react-m';
import { listContainer, listItem } from '@/lib/motion';

type DivProps = Omit<
  ComponentProps<'div'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
>;

export function StaggerList({ show, ...props }: DivProps & { show: boolean }) {
  return (
    <m.div
      variants={listContainer}
      initial={false}
      animate={show ? 'visible' : 'hidden'}
      {...props}
    />
  );
}

export function StaggerItem(
  props: Omit<
    ComponentProps<'section'>,
    'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
  >,
) {
  return <m.section variants={listItem} {...props} />;
}
