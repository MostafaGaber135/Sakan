'use client';

import type { ReactNode } from 'react';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import { ENTER } from '@/lib/motion';

/**
 * The animation features load with the page, not after it. Loaded later, they changed the motion
 * context while big pages were still hydrating, and React then threw away the server HTML inside
 * the page's loading boundary and rendered it all again in the browser. Keep them synchronous.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={ENTER}>
      <LazyMotion features={domMax} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}
