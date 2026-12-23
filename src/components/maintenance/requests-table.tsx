import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { ChevronRight, Image as ImageIcon, MessageSquare, UserPlus } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatCairoDayMonthTime } from '@/lib/format';
import { isActiveStage, type ListedRequest, type RequestStage } from '@/lib/maintenance-list';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { IsolatedParts } from '@/components/ui/isolated-parts';
import { SortHeader, Table, TableWrap, Td, Th, type SortDirection } from '@/components/ui/table';
import { PriorityPill, StagePill } from './request-pills';
import type { Dictionary, Locale } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';

export type RequestRow = ListedRequest & {
  id: string;
  href: string;
  stage: RequestStage;
  assignee: { name: string; avatarUrl: string | null } | null;
  photoCount: number;
  commentCount: number;
};

type RequestsTableProps = {
  rows: RequestRow[];
  direction: SortDirection;
  sortHref: string;
  assignHref?: (requestId: string) => string;
  footer: ReactNode;
};

type Text = Dictionary['maintenance'];

function locationLabel(row: RequestRow, text: Text) {
  return row.unitNumber ?? text.commonArea;
}

function ActivityCounts({ row, text }: { row: RequestRow; text: Text }) {
  if (row.photoCount === 0 && row.commentCount === 0) {
    return null;
  }
  return (
    <span className="ms-1.5 inline-flex items-center gap-1 align-middle text-xs text-text-3">
      {row.photoCount > 0 && (
        <>
          <ImageIcon size={14} strokeWidth={2} aria-label={text.table.photos} />
          {row.photoCount}
        </>
      )}
      {row.photoCount > 0 && row.commentCount > 0 && <span aria-hidden>·</span>}
      {row.commentCount > 0 && (
        <>
          <MessageSquare size={14} strokeWidth={2} aria-label={text.table.comments} />
          {row.commentCount}
        </>
      )}
    </span>
  );
}

function AssigneeCell({
  row,
  assignHref,
  text,
}: {
  row: RequestRow;
  assignHref?: string;
  text: Text;
}) {
  if (row.assignee) {
    return (
      <span className="flex items-center gap-2">
        <Avatar name={row.assignee.name} src={row.assignee.avatarUrl} size="xs" />
        <span className={cx('text-sm', !isActiveStage(row.stage) && 'text-text-2')}>
          {row.assignee.name}
        </span>
      </span>
    );
  }
  if (assignHref) {
    return (
      <ButtonLink href={assignHref} size="xs" icon={UserPlus} scroll={false}>
        {text.table.assign}
      </ButtonLink>
    );
  }
  return <span className="text-sm text-text-3">—</span>;
}

export async function RequestsTable({
  rows,
  direction,
  sortHref,
  assignHref,
  footer,
}: RequestsTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.maintenance;
  return (
    <TableWrap footer={footer}>
      <Table>
        <thead>
          <tr>
            <Th>{text.table.request}</Th>
            <Th>{text.table.location}</Th>
            <Th>{text.table.priority}</Th>
            <Th>{text.table.status}</Th>
            <Th>{text.table.assignedTo}</Th>
            <SortHeader label={text.table.updated} href={sortHref} direction={direction} />
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => {
              const active = isActiveStage(row.stage);
              const canAssign = assignHref && row.stage === 'OPEN';
              return (
                <MotionTr key={row.id}>
                  <Td className="min-w-56">
                    <Link
                      href={row.href}
                      prefetch={false}
                      className={cx(
                        'no-underline hover:underline',
                        active ? 'font-medium text-text' : 'text-text-2',
                      )}
                    >
                      {row.title}
                    </Link>
                    <ActivityCounts row={row} text={text} />
                  </Td>
                  <Td className={cx('whitespace-nowrap', active ? 'text-text-2' : 'text-text-3')}>
                    {locationLabel(row, text)}
                  </Td>
                  <Td>
                    <PriorityPill priority={row.priority} />
                  </Td>
                  <Td>
                    <StagePill stage={row.stage} />
                  </Td>
                  <Td className="py-2">
                    <AssigneeCell
                      row={row}
                      assignHref={canAssign ? assignHref(row.id) : undefined}
                      text={text}
                    />
                  </Td>
                  <Td className={cx('whitespace-nowrap', active ? 'text-text-2' : 'text-text-3')}>
                    {formatCairoDayMonthTime(row.updatedAt, locale)}
                  </Td>
                </MotionTr>
              );
            })}
          </MotionRows>
        </tbody>
      </Table>
    </TableWrap>
  );
}

function RequestItem({ row, text, locale }: { row: RequestRow; text: Text; locale: Locale }) {
  const active = isActiveStage(row.stage);
  const meta = (
    <IsolatedParts
      parts={[
        locationLabel(row, text),
        row.assignee?.name,
        formatCairoDayMonthTime(row.updatedAt, locale),
      ]}
    />
  );

  return (
    <li className="border-t border-border first:border-t-0">
      <Link
        href={row.href}
        prefetch={false}
        className="flex min-h-14 items-center gap-3 px-4 py-3 text-text no-underline"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className={cx('font-medium', !active && 'text-text-2')}>{row.title}</span>
          <span className="flex flex-wrap gap-1.5">
            <StagePill stage={row.stage} />
            {row.priority === 'URGENT' && <PriorityPill priority={row.priority} />}
          </span>
          <span className="text-xs text-text-3">{meta}</span>
        </div>
        <ChevronRight size={18} strokeWidth={2} aria-hidden className="shrink-0 text-text-3" />
      </Link>
    </li>
  );
}

export async function RequestsList({
  rows,
  groupEarlier,
}: {
  rows: RequestRow[];
  groupEarlier: boolean;
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.maintenance;
  const current = groupEarlier ? rows.filter((row) => isActiveStage(row.stage)) : rows;
  const earlier = groupEarlier ? rows.filter((row) => !isActiveStage(row.stage)) : [];

  return (
    <div className="-mx-4 flex flex-col md:hidden">
      {current.length > 0 && (
        <ul className="border-y border-border bg-surface">
          {current.map((row) => (
            <RequestItem key={row.id} row={row} text={text} locale={locale} />
          ))}
        </ul>
      )}
      {earlier.length > 0 && (
        <>
          <h2 className="px-4 pt-6 pb-2 text-sm font-semibold text-text-2">{text.table.earlier}</h2>
          <ul className="border-y border-border bg-surface">
            {earlier.map((row) => (
              <RequestItem key={row.id} row={row} text={text} locale={locale} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
