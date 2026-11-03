import { UserPlus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listMembers } from '@/server/services/member';
import { listActiveResidents } from '@/server/services/resident';
import { listOpenInvitations } from '@/server/services/invitation';
import { getAvatarUrl } from '@/server/services/profile';
import { can } from '@/lib/permissions';
import { RESIDENT_TYPE_LABELS } from '@/lib/labels';
import { ROLE_LABELS } from '@/lib/navigation';
import { countByRole, parseMemberListQuery, shapeMemberList } from '@/lib/members';
import { workspacePath } from '@/lib/paths';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { peopleHave, pluralize, shortPlaceName } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, Tabs } from '@/components/ui/tabs';
import { TableFooter } from '@/components/ui/table';
import { MobileHeader } from '@/components/shell/mobile-header';
import { DIALOG_PARAM } from '@/components/ui/use-url-dialog';
import { InvitationsTable } from '@/components/members/invitations-table';
import { INVITE_DIALOG, InviteMemberDialog } from '@/components/members/invite-member-dialog';
import { MembersAlert, MembersFeedbackProvider } from '@/components/members/members-feedback';
import { MembersList, MembersTable, type MemberRow } from '@/components/members/members-table';

const ROLE_CHIPS = ['ALL', 'ADMIN', 'TREASURER', 'STAFF', 'RESIDENT'] as const;

type Residency = Awaited<ReturnType<typeof listActiveResidents>>[number];

// "A-301 · owner" for every unit a member currently lives in.
function unitLabelsByUser(residencies: Residency[]) {
  const labels = new Map<string, string[]>();
  for (const residency of residencies) {
    const label = `${residency.unit.number} · ${RESIDENT_TYPE_LABELS[residency.type].toLowerCase()}`;
    labels.set(residency.userId, [...(labels.get(residency.userId) ?? []), label]);
  }
  return labels;
}

export default async function MembersPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/members'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'members:update-role');
  const canInvite = can(membership.role, 'members:invite');
  const showInvitations = canInvite && firstParam(search, 'view') === 'invitations';
  const placeName = shortPlaceName(workspace.name);

  const [members, residencies, invitations] = await Promise.all([
    listMembers(workspaceId),
    listActiveResidents(workspaceId),
    canInvite ? listOpenInvitations(workspaceId) : Promise.resolve([]),
  ]);

  const unitLabels = unitLabelsByUser(residencies);
  const rows: MemberRow[] = members.map((member) => ({
    memberId: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    joinedAt: member.createdAt,
    avatarUrl: getAvatarUrl(member.user),
    units: unitLabels.get(member.userId) ?? [],
    isYou: member.userId === membership.userId,
  }));

  const query = parseMemberListQuery(search);
  const roleCounts = countByRole(rows);
  const { visible, total } = shapeMemberList(rows, query);
  const basePath = workspacePath(workspaceId, 'members');
  const now = new Date();
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const inviteHref = link({ [DIALOG_PARAM]: INVITE_DIALOG });

  return (
    <MembersFeedbackProvider>
      <MobileHeader
        title="Members"
        backHref={workspacePath(workspaceId)}
        action={
          canInvite && (
            <ButtonLink
              href={inviteHref}
              variant="ghost"
              iconOnly
              icon={UserPlus}
              aria-label="Invite member"
            />
          )
        }
      />
      <div className="hidden md:block">
        <PageHeader
          title="Members"
          description={`${peopleHave(members.length)} access to ${placeName}. Residents are linked to units from Units.`}
          actions={
            canInvite && (
              <ButtonLink href={inviteHref} variant="primary" icon={UserPlus} scroll={false}>
                Invite member
              </ButtonLink>
            )
          }
        />
      </div>
      {canInvite && <InviteMemberDialog workspaceId={workspaceId} />}
      <MembersAlert workspaceName={placeName} />

      {canInvite && (
        <Tabs
          label="Members views"
          items={[
            {
              href: link({ view: null }),
              label: 'Members',
              count: members.length,
              active: !showInvitations,
            },
            {
              href: link({ view: 'invitations' }),
              label: 'Pending invitations',
              count: invitations.length,
              active: showInvitations,
            },
          ]}
        />
      )}

      {showInvitations ? (
        <InvitationsTable invitations={invitations} workspaceId={workspaceId} now={now} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <form action={basePath} className="w-full sm:w-[280px]">
              {query.role !== 'ALL' && <input type="hidden" name="role" value={query.role} />}
              <SearchInput
                name="q"
                defaultValue={query.search}
                placeholder="Search by name or email"
                aria-label="Search members"
              />
            </form>
            <FilterChips
              label="Filter by role"
              items={ROLE_CHIPS.map((role) => ({
                href: link({ role: role === 'ALL' ? null : role, show: null }),
                label: role === 'ALL' ? 'All' : ROLE_LABELS[role],
                count: roleCounts[role],
                active: query.role === role,
              }))}
            />
          </div>
          <div className="hidden md:block">
            <MembersTable
              rows={visible}
              canManage={canManage}
              workspaceId={workspaceId}
              workspaceName={placeName}
              sort={{ column: query.sort, direction: query.direction }}
              sortHref={(column) => {
                const next = nextSort(column, { sort: query.sort, direction: query.direction });
                return link({ sort: next.sort, dir: next.direction });
              }}
              assignedRequestsHref={(userId) =>
                `${workspacePath(workspaceId, 'maintenance')}?assignee=${userId}`
              }
              activityHref={(userId) => `${workspacePath(workspaceId, 'audit')}?actor=${userId}`}
              footer={
                <TableFooter>
                  <span>
                    Showing {visible.length} of {pluralize(total, 'member')}
                  </span>
                  {visible.length < total && (
                    <ButtonLink href={link({ show: 'all' })} size="sm">
                      Show all
                    </ButtonLink>
                  )}
                </TableFooter>
              }
            />
          </div>
          <MembersList rows={visible} />
          {canInvite && invitations.length > 0 && (
            <section className="hidden flex-col gap-3 md:flex">
              <h2 className="text-h2">Pending invitations</h2>
              <InvitationsTable invitations={invitations} workspaceId={workspaceId} now={now} />
            </section>
          )}
        </>
      )}
    </MembersFeedbackProvider>
  );
}
