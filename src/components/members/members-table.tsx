import type { ReactNode } from 'react';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { MemberRole } from '@/generated/prisma/client';
import { formatCairoDate, formatList } from '@/lib/format';
import { getDictionary, getLocale } from '@/server/i18n';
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

function NameCell({ row, showEmail, you }: { row: MemberRow; showEmail: boolean; you: string }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={row.name} src={row.avatarUrl} />
      <div className="min-w-0">
        <p className="truncate">
          {row.name}
          {row.isYou && <span className="text-sm text-text-3">{you}</span>}
        </p>
        {showEmail && (
          <p className="truncate text-sm text-text-3">
            <span className="latin-digits">{row.email}</span>
          </p>
        )}
      </div>
    </div>
  );
}

export async function MembersTable({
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
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.members.table;
  const directionOf = (column: 'name' | 'joined') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap footer={footer}>
      <Table>
        <thead>
          <tr>
            <SortHeader label={text.name} href={sortHref('name')} direction={directionOf('name')} />
            <Th>{text.role}</Th>
            <Th>{text.units}</Th>
            <SortHeader
              label={text.joined}
              href={sortHref('joined')}
              direction={directionOf('joined')}
            />
            {canManage && <Th aria-label={text.actions} />}
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => (
              <MotionTr key={row.memberId}>
                <Td className="py-2.5">
                  <NameCell row={row} showEmail={canManage} you={text.you} />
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
                      {dictionary.roles[row.role]}
                    </Pill>
                  )}
                </Td>
                <Td>
                  {row.units.length > 0 ? (
                    formatList(row.units, locale, 'unit')
                  ) : (
                    <span className="text-text-3">—</span>
                  )}
                </Td>
                <Td className="whitespace-nowrap">{formatCairoDate(row.joinedAt, locale)}</Td>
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
    </TableWrap>
  );
}

export async function MembersList({ rows }: { rows: MemberRow[] }) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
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
              {row.isYou && (
                <span className="text-sm text-text-3">{dictionary.members.table.you}</span>
              )}
            </p>
            <p className="truncate text-xs text-text-3">
              {formatList(row.units, locale, 'unit') || dictionary.roles[row.role]}
            </p>
          </div>
          <Pill tone={row.role === 'ADMIN' ? 'solid' : 'outline'}>
            {dictionary.roles[row.role]}
          </Pill>
        </li>
      ))}
    </ul>
  );
}
