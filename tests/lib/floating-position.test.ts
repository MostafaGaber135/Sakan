import { describe, expect, it } from 'vitest';
import { placeFloating } from '@/lib/floating-position';

const VIEWPORT = { width: 1280, height: 800 };
const SIZE = { width: 220, height: 300 };
const anchor = (left: number, top: number) => ({ left, top, right: left + 28, bottom: top + 28 });

describe('placeFloating', () => {
  it('opens below the button, lined up with its start edge', () => {
    expect(placeFloating(anchor(100, 100), SIZE, VIEWPORT, 'start', 'ltr')).toEqual({
      left: 100,
      top: 134,
    });
  });

  it('lines up with the end edge, which is the left side in Arabic', () => {
    expect(placeFloating(anchor(600, 100), SIZE, VIEWPORT, 'end', 'ltr').left).toBe(408);
    expect(placeFloating(anchor(600, 100), SIZE, VIEWPORT, 'end', 'rtl').left).toBe(600);
  });

  it('opens above when there is no room below', () => {
    expect(placeFloating(anchor(100, 600), SIZE, VIEWPORT, 'start', 'ltr').top).toBe(294);
  });

  it('stays inside the screen when the button is near an edge', () => {
    const nearLeft = placeFloating(anchor(20, 100), SIZE, VIEWPORT, 'start', 'rtl');
    const nearRight = placeFloating(anchor(1200, 100), SIZE, VIEWPORT, 'start', 'ltr');

    expect(nearLeft.left).toBe(8);
    expect(nearRight.left).toBe(1280 - 220 - 8);
  });

  it('pins to the top when it fits neither above nor below', () => {
    const tall = { width: 220, height: 700 };
    expect(placeFloating(anchor(100, 300), tall, VIEWPORT, 'start', 'ltr').top).toBe(8);
  });
});
