type Rect = { left: number; top: number; right: number; bottom: number };
type Size = { width: number; height: number };

/** Space kept between the menu and its button, and between the menu and the screen edge. */
const GAP = 6;
const EDGE = 8;

function clamp(value: number, smallest: number, largest: number) {
  return Math.min(Math.max(value, smallest), Math.max(smallest, largest));
}

function horizontal(anchor: Rect, width: number, align: 'start' | 'end', direction: 'ltr' | 'rtl') {
  // "start" is the left edge in English and the right edge in Arabic.
  const alignLeftEdges = (align === 'start') === (direction === 'ltr');
  return alignLeftEdges ? anchor.left : anchor.right - width;
}

function vertical(anchor: Rect, height: number, viewportHeight: number) {
  const below = anchor.bottom + GAP;
  if (below + height <= viewportHeight - EDGE) {
    return below;
  }
  const above = anchor.top - GAP - height;
  return above >= EDGE ? above : EDGE;
}

/** Where a menu opened from `anchor` goes so that all of it stays on screen. */
export function placeFloating(
  anchor: Rect,
  size: Size,
  viewport: Size,
  align: 'start' | 'end',
  direction: 'ltr' | 'rtl',
) {
  return {
    left: clamp(
      horizontal(anchor, size.width, align, direction),
      EDGE,
      viewport.width - size.width - EDGE,
    ),
    top: vertical(anchor, size.height, viewport.height),
  };
}
