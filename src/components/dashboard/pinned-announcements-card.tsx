import Link from 'next/link';
import { Pin } from 'lucide-react';
import { formatCairoDateTime } from '@/lib/format';
import { Card, CardHeader } from '@/components/ui/card';

type PinnedAnnouncement = {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  createdBy: { name: string };
};

export function PinnedAnnouncementsCard({
  announcements,
  allHref,
}: {
  announcements: PinnedAnnouncement[];
  allHref: string;
}) {
  return (
    <Card>
      <CardHeader
        title="Pinned announcements"
        aside={
          <Link
            href={allHref}
            className="text-sm font-medium text-accent-text no-underline hover:underline"
          >
            All announcements
          </Link>
        }
      />
      {announcements.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-3">Nothing is pinned right now.</p>
      ) : (
        <ul>
          {announcements.map((announcement) => (
            <li
              key={announcement.id}
              className="flex gap-4 border-b border-border px-5 py-4 last:border-b-0"
            >
              <Pin size={16} strokeWidth={1.75} aria-hidden className="mt-1 shrink-0 text-text-3" />
              <div className="min-w-0">
                <p className="text-base font-semibold">{announcement.title}</p>
                <p className="line-clamp-2 text-base whitespace-pre-line text-text-2">
                  {announcement.body}
                </p>
                <p className="mt-1 text-sm text-text-3">
                  {announcement.createdBy.name} · {formatCairoDateTime(announcement.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
