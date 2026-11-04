'use client';

import * as m from 'motion/react-m';
import { cx } from '@/lib/class-names';
import { SPRING } from '@/lib/motion';

export function ActiveIndicator({ layoutId, className }: { layoutId: string; className?: string }) {
  return (
    <m.span
      aria-hidden
      layoutId={layoutId}
      transition={SPRING.snappy}
      className={cx('pointer-events-none absolute -z-10', className)}
    />
  );
}
