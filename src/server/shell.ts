import 'server-only';
import { cache } from 'react';
import type { MemberRole } from '@/generated/prisma/client';
import { requireMember } from '@/server/auth/permissions';
import { requireUser } from '@/server/auth/session';
import { getThemePreference } from '@/server/theme';
import { assistantEnabled } from '@/server/assistant/client';
import { getDictionary } from '@/server/i18n';
import { getAvatarUrl, getProfile } from '@/server/services/profile';
import { listWorkspacesForUser } from '@/server/services/workspace';
import { listUserUnitsByWorkspace } from '@/server/services/resident';
import { countMembers } from '@/server/services/member';
import { countUnits } from '@/server/services/unit';
import { countActiveRequests } from '@/server/services/maintenance';
import { countOpenPolls } from '@/server/services/poll';
import { countUnreadNotifications } from '@/server/services/notification';
import { countUnreadMessages } from '@/server/services/chat';
import type { NavCounts } from '@/lib/navigation';
import type { Dictionary } from '@/lib/i18n';
import { shortPlaceName } from '@/lib/text';
import { isDemoUserId } from '@/lib/demo';

type UnitRef = { id: string; number: string };

function workspaceDetail(
  dictionary: Dictionary,
  role: MemberRole,
  unitCount: number,
  myUnits: UnitRef[],
) {
  const roleLabel = dictionary.roles[role];
  if (role === 'RESIDENT' && myUnits.length > 0) {
    const numbers = myUnits.map((unit) => unit.number).join(', ');
    return `${roleLabel} · ${dictionary.shell.unitNumbers(numbers)}`;
  }
  return `${roleLabel} · ${dictionary.shell.unitCount(unitCount)}`;
}

export const loadUserShell = cache(async () => {
  const user = await requireUser();
  const [profile, theme, workspaces, unitsByWorkspace, unreadNotifications, dictionary] =
    await Promise.all([
      getProfile(user.id),
      getThemePreference(),
      listWorkspacesForUser(user.id),
      listUserUnitsByWorkspace(user.id),
      countUnreadNotifications(user.id),
      getDictionary(),
    ]);

  return {
    user: {
      name: profile.name,
      email: profile.email,
      emailVerified: profile.emailVerified,
      avatarUrl: getAvatarUrl(profile),
      theme,
      unreadNotifications,
      demo: isDemoUserId(user.id),
    },
    workspaces: workspaces.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      detail: workspaceDetail(
        dictionary,
        workspace.members[0]?.role ?? 'RESIDENT',
        workspace._count.units,
        unitsByWorkspace.get(workspace.id) ?? [],
      ),
    })),
    unitsByWorkspace,
    dictionary,
  };
});

async function loadNavCounts(workspaceId: string, userId: string, role: MemberRole) {
  const actor = { userId, role };
  const [members, units, activeRequests, assignedRequests, openPolls, unreadChat] =
    await Promise.all([
      countMembers(workspaceId),
      countUnits(workspaceId),
      countActiveRequests(workspaceId, actor),
      role === 'STAFF'
        ? countActiveRequests(workspaceId, actor, { assignedToActor: true })
        : Promise.resolve(0),
      countOpenPolls(workspaceId),
      countUnreadMessages(workspaceId, userId),
    ]);

  const counts: NavCounts = {
    members,
    units,
    maintenance: activeRequests,
    assigned: assignedRequests,
    polls: openPolls,
    chat: unreadChat,
  };
  return { counts, unitCount: units };
}

export async function loadWorkspaceShell(workspaceId: string) {
  const [{ membership, workspace }, userShell] = await Promise.all([
    requireMember(workspaceId),
    loadUserShell(),
  ]);
  const { counts, unitCount } = await loadNavCounts(
    workspaceId,
    membership.userId,
    membership.role,
  );
  const myUnits = userShell.unitsByWorkspace.get(workspaceId) ?? [];
  const { dictionary } = userShell;

  return {
    user: userShell.user,
    workspaces: userShell.workspaces,
    role: membership.role,
    current: {
      id: workspace.id,
      name: workspace.name,
      roleLabel: dictionary.roles[membership.role],
      detail: workspaceDetail(dictionary, membership.role, unitCount, myUnits),
    },
    nav: { workspaceId, role: membership.role, myUnit: myUnits[0], counts, dictionary },
    summary: `${shortPlaceName(workspace.name)} · ${dictionary.shell.unitCount(unitCount)}`,
    // Demo visitors get canned answers, so they see Sakai even without an API key.
    assistant: assistantEnabled() || isDemoUserId(membership.userId),
  };
}
