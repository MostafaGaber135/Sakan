import type { ReactElement } from 'react';
import { domMax, LazyMotion } from 'motion/react';
import { describe, expect, it } from 'vitest';
import { MotionProvider } from '@/components/motion/motion-provider';

type Element = ReactElement<{ children: ReactElement<{ features: unknown; strict: boolean }> }>;

describe('MotionProvider', () => {
  // Features loaded by a function arrive after the page opens and change the motion context
  // mid-hydration, which made React render every workspace page twice (e2e/hydration.spec.ts).
  it('gives LazyMotion its features at once, not as something to load later', () => {
    const lazy = (MotionProvider({ children: null }) as Element).props.children;

    expect(lazy.type).toBe(LazyMotion);
    expect(typeof lazy.props.features).not.toBe('function');
    expect(lazy.props.features).toBe(domMax);
    expect(lazy.props.strict).toBe(true);
  });
});
