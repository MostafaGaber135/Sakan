export const EARLIER_PAGE_SIZE = 10;

export function splitAnnouncements<Item extends { pinned: boolean }>(
  announcements: Item[],
  showAll: boolean,
) {
  const pinned = announcements.filter((announcement) => announcement.pinned);
  const earlier = announcements.filter((announcement) => !announcement.pinned);
  return {
    pinned,
    earlier: showAll ? earlier : earlier.slice(0, EARLIER_PAGE_SIZE),
    hiddenCount: showAll ? 0 : Math.max(earlier.length - EARLIER_PAGE_SIZE, 0),
  };
}
