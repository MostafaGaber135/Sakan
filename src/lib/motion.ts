import { stagger, type Transition, type Variants } from 'motion/react';

export const DURATION = { fast: 0.15, base: 0.22, slow: 0.35 } as const;

export const EASE = {
  enter: [0.16, 1, 0.3, 1],
  exit: [0.7, 0, 0.84, 0],
} as const;

export const SPRING = {
  snappy: { type: 'spring', visualDuration: 0.22, bounce: 0 },
  soft: { type: 'spring', visualDuration: 0.35, bounce: 0.18 },
} as const satisfies Record<string, Transition>;

export const ENTER: Transition = { duration: DURATION.base, ease: EASE.enter };
export const EXIT: Transition = { duration: DURATION.fast, ease: EASE.exit };

export const STAGGER_SECONDS = 0.04;
export const RISE_PX = 10;
export const SLIDE_PX = 24;
export const DIALOG_START_SCALE = 0.96;
export const PRESS_SCALE = 0.97;
export const COUNT_SECONDS = 0.6;
export const SHAKE_PX = 6;
export const SHAKE_SECONDS = 0.28;
export const DOT_START_SCALE = 0.6;
export const SHEET_DISMISS_OFFSET_PX = 120;
export const SHEET_DISMISS_VELOCITY = 600;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: RISE_PX },
  visible: { opacity: 1, y: 0, transition: ENTER },
  exit: { opacity: 0, y: RISE_PX / 2, transition: EXIT },
};

export const fadeScale: Variants = {
  hidden: { opacity: 0, scale: DIALOG_START_SCALE },
  visible: { opacity: 1, scale: 1, transition: ENTER },
  exit: { opacity: 0, scale: DIALOG_START_SCALE, transition: EXIT },
};

export const slideFromEnd: Variants = {
  hidden: (direction: number = 1) => ({ opacity: 0, x: SLIDE_PX * direction }),
  visible: { opacity: 1, x: 0, transition: SPRING.soft },
  exit: (direction: number = 1) => ({ opacity: 0, x: SLIDE_PX * direction, transition: EXIT }),
};

export const listContainer: Variants = {
  hidden: {},
  visible: { transition: { delayChildren: stagger(STAGGER_SECONDS) } },
};

export const listItem: Variants = {
  hidden: { opacity: 0, y: RISE_PX / 2 },
  visible: { opacity: 1, y: 0, transition: ENTER },
  exit: { opacity: 0, transition: EXIT },
};

export function endDirection() {
  return typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? -1 : 1;
}
