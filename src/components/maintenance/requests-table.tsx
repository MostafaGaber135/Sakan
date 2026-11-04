import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { ChevronRight, Image as ImageIcon, MessageSquare, UserPlus } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatCairoDayMonthTime } from '@/lib/format';
import { isActiveStage, type ListedRequest, type RequestStage } from '@/lib/maintenance-list';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { SortHeader, Table, TableWrap, Td, Th, type SortDirection } from '@/components/ui/table';
import { PriorityPill, StagePill } from './request-pills';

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

function locationLabel(row: RequestRow) {
  return row.unitNumber ?? 'Common area';
}

function ActivityCounts({ row }: { row: RequestRow }) {
  if (row.photoCount === 0 && row.commentCount === 0) {
    return null;
  }
  return (
    <span className="ms-1.5 inline-flex items-center gap-1 align-middle text-xs text-text-3">
      {row.photoCount > 0 && (
        <>
          <ImageIcon size={12} strokeWidth={1.75} aria-label="Photos" />
          {row.photoCount}
        </>
      )}
      {row.photoCount > 0 && row.commentCount > 0 && <span aria-hidden>·</span>}
      {row.commentCount > 0 && (
        <>
          <MessageSquare size={12} strokeWidth={1.75} aria-label="Comments" />
          {row.commentCount}
        </>
      )}
    </span>
  );
}

function AssigneeCell({ row, assignHref }: { row: RequestRow; assignHref?: string }) {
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
        Assign
      </ButtonLink>
    );
  }
  return <span className="text-sm text-text-3">—</span>;
}

export function RequestsTable({
  rows,
  direction,
  sortHref,
  assignHref,
  footer,
}: RequestsTableProps) {
  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <Th>Request</Th>
            <Th>Location</Th>
            <Th>Priority</Th>
            <Th>Status</Th>
            <Th>Assigned to</Th>
            <SortHeader label="Updated" href={sortHref} direction={direction} />
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => {
              const active = isActiveStage(row.stage);
              const canAssign = assignHref && row.stage === 'OPEN';
              return (
                <MotionTr key={row.id}>
                  <Td>
                    <Link
                      href={row.href}
                      className={cx(
                        'no-underline hover:underline',
                        active ? 'font-medium text-text' : 'text-text-2',
                      )}
                    >
                      {row.title}
                    </Link>
                    <ActivityCounts row={row} />
                  </Td>
                  <Td className={active ? 'text-text-2' : 'text-text-3'}>{locationLabel(row)}</Td>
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
                    />
                  </Td>
                  <Td className={cx('whitespace-nowrap', active ? 'text-text-2' : 'text-text-3')}>
                    {formatCairoDayMonthTime(row.updatedAt)}
                  </Td>
                </MotionTr>
              );
            })}
          </MotionRows>
        </tbody>
      </Table>
      {footer}
    </TableWrap>
  );
}

function RequestItem({ row }: { row: RequestRow }) {
  const active = isActiveStage(row.stage);
  const meta = [locationLabel(row), row.assignee?.name, formatCairoDayMonthTime(row.updatedAt)]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="border-t border-border first:border-t-0">
      <Link
        href={row.href}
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
        <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="shrink-0 text-text-3" />
      </Link>
    </li>
  );
}

export function RequestsList({
  rows,
  groupEarlier,
}: {
  rows: RequestRow[];
  groupEarlier: boolean;
}) {
  const current = groupEarlier ? rows.filter((row) => isActiveStage(row.stage)) : rows;
  const earlier = groupEarlier ? rows.filter((row) => !isActiveStage(row.stage)) : [];

  return (
    <div className="-mx-4 flex flex-col md:hidden">
      {current.length > 0 && (
        <ul className="border-y border-border bg-surface">
          {current.map((row) => (
            <RequestItem key={row.id} row={row} />
          ))}
        </ul>
      )}
      {earlier.length > 0 && (
        <>
          <h2 className="px-4 pt-6 pb-2 text-sm font-semibold text-text-2">Earlier</h2>
          <ul className="border-y border-border bg-surface">
            {earlier.map((row) => (
              <RequestItem key={row.id} row={row} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
