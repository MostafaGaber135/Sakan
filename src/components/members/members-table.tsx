import type { ReactNode } from 'react';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { MemberRole } from '@/generated/prisma/client';
import { formatCairoDate } from '@/lib/format';
import { ROLE_LABELS } from '@/lib/navigation';
import { Avatar } from '@/components/ui/avatar';
import { Pill } from '@/components/ui/pill';
import { SortHeader, Table, TableWrap, Td, Th, type SortDirection } from '@/components/ui/table';
import { MemberMenu } from './member-menu';
import { RoleSelect } from './role-select';

export type MemberRow = {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  joinedAt: Date;
  avatarUrl: string | null;
  units: string[];
  isYou: boolean;
};

type MembersTableProps = {
  rows: MemberRow[];
  canManage: boolean;
  workspaceId: string;
  workspaceName: string;
  sortHref: (column: 'name' | 'joined') => string;
  sort: { column: 'name' | 'joined'; direction: SortDirection };
  assignedRequestsHref: (userId: string) => string;
  activityHref: (userId: string) => string;
  footer: ReactNode;
};

function NameCell({ row, showEmail }: { row: MemberRow; showEmail: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={row.name} src={row.avatarUrl} />
      <div className="min-w-0">
        <p className="truncate">
          {row.name}
          {row.isYou && <span className="text-sm text-text-3"> (you)</span>}
        </p>
        {showEmail && <p className="truncate text-sm text-text-3">{row.email}</p>}
      </div>
    </div>
  );
}

export function MembersTable({
  rows,
  canManage,
  workspaceId,
  workspaceName,
  sortHref,
  sort,
  assignedRequestsHref,
  activityHref,
  footer,
}: MembersTableProps) {
  const directionOf = (column: 'name' | 'joined') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <SortHeader label="Name" href={sortHref('name')} direction={directionOf('name')} />
            <Th>Role</Th>
            <Th>Units</Th>
            <SortHeader
              label="Joined"
              href={sortHref('joined')}
              direction={directionOf('joined')}
            />
            {canManage && <Th aria-label="Actions" />}
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => (
              <MotionTr key={row.memberId}>
                <Td className="py-2.5">
                  <NameCell row={row} showEmail={canManage} />
                </Td>
                <Td className="py-2.5">
                  {canManage ? (
                    <RoleSelect
                      workspaceId={workspaceId}
                      memberId={row.memberId}
                      memberName={row.name}
                      role={row.role}
                    />
                  ) : (
                    <Pill tone={row.role === 'ADMIN' ? 'solid' : 'outline'}>
                      {ROLE_LABELS[row.role]}
                    </Pill>
                  )}
                </Td>
                <Td>
                  {row.units.length > 0 ? (
                    row.units.join(', ')
                  ) : (
                    <span className="text-text-3">—</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap">{formatCairoDate(row.joinedAt)}</Td>
                {canManage && (
                  <Td align="end">
                    <MemberMenu
                      workspaceId={workspaceId}
                      workspaceName={workspaceName}
                      memberId={row.memberId}
                      memberName={row.name}
                      assignedRequestsHref={
                        row.role === 'STAFF' ? assignedRequestsHref(row.userId) : undefined
                      }
                      activityHref={activityHref(row.userId)}
                    />
                  </Td>
                )}
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
      </Table>
      {footer}
    </TableWrap>
  );
}

export function MembersList({ rows }: { rows: MemberRow[] }) {
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((row) => (
        <li
          key={row.memberId}
          className="flex min-h-14 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0"
        >
          <Avatar name={row.name} src={row.avatarUrl} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base">
              {row.name}
              {row.isYou && <span className="text-sm text-text-3"> (you)</span>}
            </p>
            <p className="truncate text-xs text-text-3">
              {row.units.join(', ') || ROLE_LABELS[row.role]}
            </p>
          </div>
          <Pill tone={row.role === 'ADMIN' ? 'solid' : 'outline'}>{ROLE_LABELS[row.role]}</Pill>
        </li>
      ))}
    </ul>
  );
}
