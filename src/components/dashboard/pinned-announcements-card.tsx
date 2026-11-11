import Link from 'next/link';
import { Pin } from 'lucide-react';
import { formatCairoDateTime } from '@/lib/format';
import { Card, CardHeader } from '@/components/ui/card';
import { getDictionary, getLocale } from '@/server/i18n';

type PinnedAnnouncement = {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  createdBy: { name: string };
};

export async function PinnedAnnouncementsCard({
  announcements,
  allHref,
}: {
  announcements: PinnedAnnouncement[];
  allHref: string;
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.dashboard;
  return (
    <Card>
      <CardHeader
        title={text.pinnedAnnouncements}
        aside={
          <Link
            href={allHref}
            className="text-sm font-medium text-accent-text no-underline hover:underline"
          >
            {text.allAnnouncements}
          </Link>
        }
      />
      {announcements.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-3">{text.nothingPinned}</p>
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
                  {announcement.createdBy.name} ·{' '}
                  {formatCairoDateTime(announcement.createdAt, locale)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
