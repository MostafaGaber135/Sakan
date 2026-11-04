'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { animate, stagger, useReducedMotion } from 'motion/react';
import { ENTER, RISE_PX, STAGGER_SECONDS } from '@/lib/motion';
import { useMountedAfterHydration } from './hydration';

const MAX_STAGGERED_SECTIONS = 6;

export function PageReveal({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const afterHydration = useMountedAfterHydration();
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (!afterHydration || !ref.current) {
      return;
    }
    const sections = [...ref.current.children]
      .filter((element): element is HTMLElement => element instanceof HTMLElement)
      .slice(0, MAX_STAGGERED_SECTIONS);
    const keyframes = reduced ? { opacity: [0, 1] } : { opacity: [0, 1], y: [RISE_PX, 0] };
    const controls = animate(sections, keyframes, { ...ENTER, delay: stagger(STAGGER_SECONDS) });
    controls.then(() => {
      for (const section of sections) {
        section.style.removeProperty('transform');
        section.style.removeProperty('opacity');
      }
    });
    return () => controls.stop();
  }, [afterHydration, reduced]);

  return (
    <div ref={ref} className="contents">
      {children}
    </div>
  );
}
