'use client';

import { useRef, type ReactNode } from 'react';
import * as m from 'motion/react-m';
import { cx } from '@/lib/class-names';
import { DOT_START_SCALE, DURATION, EASE, SPRING } from '@/lib/motion';

function useChangedSinceMount<Value>(value: Value) {
  const first = useRef(value);
  return first.current !== value;
}

export function TimelineDot({
  state,
  className,
  children,
}: {
  state: string;
  className: string;
  children: ReactNode;
}) {
  const changed = useChangedSinceMount(state);
  return (
    <m.span
      key={state}
      className={className}
      initial={changed ? { scale: DOT_START_SCALE, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={SPRING.soft}
    >
      {children}
    </m.span>
  );
}

const DRAW = { duration: DURATION.slow, ease: EASE.enter };

export function TimelineConnector({ filled }: { filled: boolean }) {
  const changed = useChangedSinceMount(filled);
  return (
    <span
      aria-hidden
      className="absolute start-[9.5px] top-[22px] bottom-0.5 w-px overflow-hidden bg-border-strong"
    >
      {filled && (
        <m.span
          className={cx('block h-full w-full origin-top bg-text')}
          initial={changed ? { scaleY: 0 } : false}
          animate={{ scaleY: 1 }}
          transition={DRAW}
        />
      )}
    </span>
  );
}
