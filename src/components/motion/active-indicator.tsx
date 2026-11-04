'use client';

import * as m from 'motion/react-m';
import { cx } from '@/lib/class-names';
import { DURATION, SPRING } from '@/lib/motion';

const PULSE_OPACITY = [1, 0.55, 1];
const PULSE = { duration: DURATION.slow };

type ActiveIndicatorProps = { layoutId: string; className?: string; pulse?: boolean };

export function ActiveIndicator({ layoutId, className, pulse = false }: ActiveIndicatorProps) {
  return (
    <m.span
      aria-hidden
      layoutId={layoutId}
      transition={SPRING.snappy}
      animate={pulse ? { opacity: PULSE_OPACITY, transition: PULSE } : undefined}
      className={cx('pointer-events-none absolute -z-10', className)}
    />
  );
}
