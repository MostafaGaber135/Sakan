import { describe, expect, it } from 'vitest';
import { EARLIER_PAGE_SIZE, splitAnnouncements } from '@/lib/announcements';

const pinned = { id: 'pinned', pinned: true };
const earlier = Array.from({ length: EARLIER_PAGE_SIZE + 2 }, (_, index) => ({
  id: `earlier-${index}`,
  pinned: false,
}));

describe('splitAnnouncements', () => {
  it('keeps every pinned one and pages the earlier ones', () => {
    const view = splitAnnouncements([pinned, ...earlier], 1);

    expect(view.pinned).toEqual([pinned]);
    expect(view.earlier.items).toHaveLength(EARLIER_PAGE_SIZE);
    expect(view.earlier.pageCount).toBe(2);
  });

  it('shows the rest on the next page', () => {
    const view = splitAnnouncements([pinned, ...earlier], 2);

    expect(view.earlier.items).toHaveLength(2);
    expect(view.pinned).toEqual([pinned]);
  });
});
