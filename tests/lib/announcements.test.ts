import { describe, expect, it } from 'vitest';
import { EARLIER_PAGE_SIZE, splitAnnouncements } from '@/lib/announcements';

const pinned = { id: 'pinned', pinned: true };
const earlier = Array.from({ length: EARLIER_PAGE_SIZE + 2 }, (_, index) => ({
  id: `earlier-${index}`,
  pinned: false,
}));

describe('splitAnnouncements', () => {
  it('keeps every pinned one and pages the earlier ones', () => {
    const view = splitAnnouncements([pinned, ...earlier], false);

    expect(view.pinned).toEqual([pinned]);
    expect(view.earlier).toHaveLength(EARLIER_PAGE_SIZE);
    expect(view.hiddenCount).toBe(2);
  });

  it('shows everything when asked', () => {
    const view = splitAnnouncements([pinned, ...earlier], true);

    expect(view.earlier).toHaveLength(EARLIER_PAGE_SIZE + 2);
    expect(view.hiddenCount).toBe(0);
  });
});
