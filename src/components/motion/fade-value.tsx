'use client';

import * as m from 'motion/react-m';
import { DURATION, EASE } from '@/lib/motion';

const CHANGED_OPACITY = 0.3;
const FADE = { duration: DURATION.base, ease: EASE.enter };

export function FadeValue({ value }: { value: string }) {
  return (
    <m.span
      key={value}
      className="inline-block"
      initial={{ opacity: CHANGED_OPACITY }}
      animate={{ opacity: 1 }}
      transition={FADE}
    >
      {value}
    </m.span>
  );
}
