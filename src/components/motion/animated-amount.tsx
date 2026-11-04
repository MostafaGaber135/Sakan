'use client';

import { useLayoutEffect, useRef } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { formatAmount } from '@/lib/money';
import { COUNT_SECONDS, EASE } from '@/lib/motion';
import { useMountedAfterHydration } from './hydration';

export function AnimatedAmount({ piasters }: { piasters: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const afterHydration = useMountedAfterHydration();
  const reduced = useReducedMotion();
  const final = formatAmount(piasters);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !afterHydration || reduced || piasters === 0) {
      return;
    }
    const controls = animate(0, piasters, {
      duration: COUNT_SECONDS,
      ease: EASE.enter,
      onUpdate: (latest) => {
        element.textContent = formatAmount(Math.round(latest));
      },
    });
    return () => controls.stop();
  }, [afterHydration, reduced, piasters]);

  return (
    <span className="inline-grid">
      <span aria-hidden className="invisible col-start-1 row-start-1">
        {final}
      </span>
      <span ref={ref} className="col-start-1 row-start-1 text-end">
        {final}
      </span>
    </span>
  );
}
