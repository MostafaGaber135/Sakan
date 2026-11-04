import { paginate } from '@/lib/pagination';

export const EARLIER_PAGE_SIZE = 10;

export function splitAnnouncements<Item extends { pinned: boolean }>(
  announcements: Item[],
  page: number,
) {
  const pinned = announcements.filter((announcement) => announcement.pinned);
  const earlier = paginate(
    announcements.filter((announcement) => !announcement.pinned),
    page,
    EARLIER_PAGE_SIZE,
  );
  return { pinned, earlier };
}
