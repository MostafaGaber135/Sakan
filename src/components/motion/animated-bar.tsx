'use client';

import * as m from 'motion/react-m';
import { cx } from '@/lib/class-names';
import { DURATION, EASE } from '@/lib/motion';

const GROW = { duration: DURATION.slow, ease: EASE.enter };

export function AnimatedBar({ fraction, className }: { fraction: number; className?: string }) {
  return (
    <m.span
      className={cx('block h-full w-full origin-left rtl:origin-right', className)}
      initial={{ scaleX: 0 }}
      animate={{ scaleX: fraction }}
      transition={GROW}
    />
  );
}
