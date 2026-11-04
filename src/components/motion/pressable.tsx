'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { DURATION, PRESS_SCALE, SPRING } from '@/lib/motion';

const MotionLink = m.create(Link);

type NativeButtonProps = Omit<
  ComponentProps<'button'>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref' | 'children'
>;

const PRESS = { scale: PRESS_SCALE };
const FADE = { duration: DURATION.fast };

export function PressableButton({
  loading = false,
  spinner,
  children,
  ...props
}: NativeButtonProps & { loading?: boolean; spinner: ReactNode; children: ReactNode }) {
  return (
    <m.button whileTap={PRESS} transition={SPRING.snappy} {...props}>
      <m.span
        className="inline-flex min-w-0 items-center justify-center gap-[inherit]"
        initial={false}
        animate={{ opacity: loading ? 0 : 1 }}
        transition={FADE}
      >
        {children}
      </m.span>
      <AnimatePresence initial={false}>
        {loading && (
          <m.span
            key="spinner"
            className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={FADE}
          >
            {spinner}
          </m.span>
        )}
      </AnimatePresence>
    </m.button>
  );
}

type NativeLinkProps = Omit<
  ComponentProps<typeof Link>,
  'onDrag' | 'onDragStart' | 'onDragEnd' | 'onAnimationStart' | 'ref'
>;

export function PressableLink(props: NativeLinkProps) {
  return <MotionLink whileTap={PRESS} transition={SPRING.snappy} {...props} />;
}
