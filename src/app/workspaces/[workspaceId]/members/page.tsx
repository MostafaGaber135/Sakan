import { PageReveal } from '@/components/motion/page-reveal';
import { UserPlus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listMembers } from '@/server/services/member';
import { listActiveResidents } from '@/server/services/resident';
import { listUnitLabels } from '@/server/services/unit';
import { listOpenInvitations } from '@/server/services/invitation';
import { getAvatarUrl } from '@/server/services/profile';
import { can } from '@/lib/permissions';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary } from '@/server/i18n';
import { countByRole, parseMemberListQuery, shapeMemberList } from '@/lib/members';
import { workspacePath } from '@/lib/paths';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { shortPlaceName } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, Tabs } from '@/components/ui/tabs';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { MobileHeader } from '@/components/shell/mobile-header';
import { InvitationsTable } from '@/components/members/invitations-table';
import { InviteMemberDialog } from '@/components/members/invite-member-dialog';
import { MembersAlert, MembersFeedbackProvider } from '@/components/members/members-feedback';
import { MembersList, MembersTable, type MemberRow } from '@/components/members/members-table';
import { DIALOG_PARAM, INVITE_DIALOG } from '@/lib/dialogs';

const ROLE_CHIPS = ['ALL', 'ADMIN', 'TREASURER', 'STAFF', 'RESIDENT'] as const;

type Residency = Awaited<ReturnType<typeof listActiveResidents>>[number];

function unitLabelsByUser(
  residencies: Residency[],
  unitNames: ReadonlyMap<string, string>,
  dictionary: Dictionary,
) {
  const labels = new Map<string, string[]>();
  for (const residency of residencies) {
    const type = dictionary.labels.residentTypes[residency.type];
    const label = dictionary.members.unitLabel(
      unitNames.get(residency.unitId) ?? residency.unit.number,
      type,
    );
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

  const [members, residencies, unitNames, invitations, dictionary] = await Promise.all([
    listMembers(workspaceId),
    listActiveResidents(workspaceId),
    listUnitLabels(workspaceId),
    canInvite ? listOpenInvitations(workspaceId) : Promise.resolve([]),
    getDictionary(),
  ]);
  const text = dictionary.members;

  const unitLabels = unitLabelsByUser(residencies, unitNames, dictionary);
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
  const { visible, page } = shapeMemberList(rows, query);
  const pageHref = (number: number) => link({ [PAGE_PARAM]: String(number) });
  const invitationPage = paginate(invitations, parsePage(firstParam(search, PAGE_PARAM)));
  const basePath = workspacePath(workspaceId, 'members');
  const now = new Date();
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const inviteHref = link({ [DIALOG_PARAM]: INVITE_DIALOG });

  return (
    <MembersFeedbackProvider>
      <PageReveal>
        <MobileHeader
          title={text.title}
          backHref={workspacePath(workspaceId)}
          action={
            canInvite && (
              <ButtonLink
                href={inviteHref}
                variant="ghost"
                iconOnly
                icon={UserPlus}
                aria-label={text.invite}
              />
            )
          }
        />
        <div className="hidden md:block">
          <PageHeader
            title={text.title}
            description={text.description(members.length, placeName)}
            actions={
              canInvite && (
                <ButtonLink href={inviteHref} variant="primary" icon={UserPlus} scroll={false}>
                  {text.invite}
                </ButtonLink>
              )
            }
          />
        </div>
        {canInvite && <InviteMemberDialog workspaceId={workspaceId} />}
        <MembersAlert workspaceName={placeName} />

        {canInvite && (
          <Tabs
            label={text.viewsLabel}
            items={[
              {
                href: link({ view: null, [PAGE_PARAM]: null }),
                label: text.membersTab,
                count: members.length,
                active: !showInvitations,
              },
              {
                href: link({ view: 'invitations', [PAGE_PARAM]: null }),
                label: text.invitationsTab,
                count: invitations.length,
                active: showInvitations,
              },
            ]}
          />
        )}

        {showInvitations ? (
          <>
            <InvitationsTable
              invitations={invitationPage.items}
              workspaceId={workspaceId}
              now={now}
              footer={
                <Pagination page={invitationPage} hrefFor={pageHref} noun={text.nounInvitations} />
              }
            />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <form action={basePath} className="w-full sm:w-70">
                {query.role !== 'ALL' && <input type="hidden" name="role" value={query.role} />}
                <SearchInput
                  name="q"
                  defaultValue={query.search}
                  placeholder={text.searchPlaceholder}
                  aria-label={text.searchLabel}
                />
              </form>
              <FilterChips
                label={text.filterByRole}
                items={ROLE_CHIPS.map((role) => ({
                  href: link({ role: role === 'ALL' ? null : role, [PAGE_PARAM]: null }),
                  label: role === 'ALL' ? text.all : dictionary.roles[role],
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
                footer={<Pagination page={page} hrefFor={pageHref} noun={text.nounMembers} />}
              />
            </div>
            <MembersList rows={visible} />
            <Pagination page={page} hrefFor={pageHref} noun={text.nounMembers} placement="list" />
            {canInvite && invitations.length > 0 && (
              <section className="hidden flex-col gap-3 md:flex">
                <h2 className="text-h2">{text.invitationsTab}</h2>
                <InvitationsTable invitations={invitations} workspaceId={workspaceId} now={now} />
              </section>
            )}
          </>
        )}
      </PageReveal>
    </MembersFeedbackProvider>
  );
}
