import Link from 'next/link';
import type { Segment } from '@/lib/activity';
import { formatCairoTime } from '@/lib/format';
import { Avatar, type AvatarKind } from '@/components/ui/avatar';
import { getLocale } from '@/server/i18n';

export type ActivityRow = {
  id: string;
  actorName: string;
  actorKind: AvatarKind;
  actorAvatarUrl: string | null;
  segments: Segment[];
  meta: string;
  createdAt: Date;
};

function SegmentText({ segment }: { segment: Segment }) {
  if (segment.kind === 'strong') {
    return <span className="font-semibold">{segment.text}</span>;
  }
  if (segment.kind === 'link') {
    return <Link href={segment.href}>{segment.text}</Link>;
  }
  return segment.text;
}

export async function ActivityEntryRow({ row }: { row: ActivityRow }) {
  const locale = await getLocale();
  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-border px-5 py-3 last:border-b-0">
      <Avatar name={row.actorName} src={row.actorAvatarUrl} kind={row.actorKind} size="sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-sm">
          <span
            className={row.actorKind === 'deleted' ? 'font-semibold text-text-2' : 'font-semibold'}
          >
            {row.actorName}
          </span>{' '}
          {row.segments.map((segment, index) => (
            <SegmentText key={index} segment={segment} />
          ))}
        </p>
        {row.meta && <p className="text-xs text-text-3">{row.meta}</p>}
      </div>
      <time
        dateTime={row.createdAt.toISOString()}
        className="shrink-0 text-xs whitespace-nowrap text-text-3"
      >
        {formatCairoTime(row.createdAt, locale)}
      </time>
    </li>
  );
}
