'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { SHAKE_PX, SHAKE_SECONDS } from '@/lib/motion';

const SHAKE_KEYFRAMES = [0, -SHAKE_PX, SHAKE_PX, -SHAKE_PX / 2, SHAKE_PX / 2, 0];

export function ShakeOnError({ error, children }: { error?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const previous = useRef(error);

  useEffect(() => {
    const appeared = Boolean(error) && error !== previous.current;
    previous.current = error;
    if (!appeared || reduced || !ref.current) {
      return;
    }
    const controls = animate(ref.current, { x: SHAKE_KEYFRAMES }, { duration: SHAKE_SECONDS });
    return () => controls.stop();
  }, [error, reduced]);

  return <div ref={ref}>{children}</div>;
}
