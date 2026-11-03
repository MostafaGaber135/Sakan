// Which navigation items each role sees, in which groups, and where each item points.
// Items a role can't use are left out, never disabled; the pages enforce the same rules.
import type { MemberRole } from '@/generated/prisma/client';
import { PROFILE_PATH, unitStatementPath, workspacePath } from '@/lib/paths';

export type NavKey =
  | 'dashboard'
  | 'members'
  | 'units'
  | 'myUnit'
  | 'finance'
  | 'expenses'
  | 'maintenance'
  | 'assigned'
  | 'announcements'
  | 'polls'
  | 'activity'
  | 'account';

export type NavCounts = Partial<Record<NavKey, number>>;

export type NavItem = {
  key: NavKey;
  label: string;
  shortLabel: string;
  href: string;
  count?: number;
};

export type NavGroup = { label?: string; items: NavItem[] };

type GroupPlan = { label?: string; keys: NavKey[] };

const SIDEBAR_PLAN: Record<MemberRole, GroupPlan[]> = {
  ADMIN: [
    { keys: ['dashboard'] },
    { label: 'Building', keys: ['members', 'units'] },
    { label: 'Money', keys: ['finance', 'expenses'] },
    { label: 'Community', keys: ['maintenance', 'announcements', 'polls'] },
    { label: 'Admin', keys: ['activity'] },
  ],
  TREASURER: [
    { keys: ['dashboard'] },
    { label: 'Building', keys: ['units'] },
    { label: 'Money', keys: ['finance', 'expenses'] },
    { label: 'Community', keys: ['maintenance', 'announcements', 'polls'] },
  ],
  STAFF: [
    { keys: ['dashboard'] },
    { label: 'Work', keys: ['assigned'] },
    { label: 'Community', keys: ['announcements'] },
  ],
  RESIDENT: [
    { keys: ['dashboard', 'myUnit'] },
    { label: 'Money', keys: ['expenses'] },
    { label: 'Community', keys: ['maintenance', 'announcements', 'polls'] },
  ],
};

// The five bottom-bar slots on mobile; the fifth is always "More".
const MOBILE_PLAN: Record<MemberRole, NavKey[]> = {
  ADMIN: ['dashboard', 'units', 'finance', 'maintenance'],
  TREASURER: ['dashboard', 'units', 'finance', 'maintenance'],
  STAFF: ['dashboard', 'assigned', 'announcements', 'account'],
  RESIDENT: ['dashboard', 'myUnit', 'maintenance', 'announcements'],
};

type NavContext = {
  workspaceId: string;
  role: MemberRole;
  myUnit?: { id: string; number: string };
  counts?: NavCounts;
};

function describe(key: NavKey, context: NavContext): Omit<NavItem, 'count'> | null {
  const { workspaceId, role, myUnit } = context;
  const items: Record<NavKey, Omit<NavItem, 'key' | 'count'> | null> = {
    dashboard: {
      label: role === 'RESIDENT' ? 'Home' : 'Dashboard',
      shortLabel: 'Home',
      href: workspacePath(workspaceId),
    },
    members: {
      label: 'Members',
      shortLabel: 'Members',
      href: workspacePath(workspaceId, 'members'),
    },
    units: { label: 'Units', shortLabel: 'Units', href: workspacePath(workspaceId, 'units') },
    myUnit: myUnit
      ? {
          label: `My unit · ${myUnit.number}`,
          shortLabel: 'My unit',
          href: unitStatementPath(workspaceId, myUnit.id),
        }
      : null,
    finance: { label: 'Finance', shortLabel: 'Money', href: workspacePath(workspaceId, 'finance') },
    expenses: {
      label: 'Expenses',
      shortLabel: 'Expenses',
      href: workspacePath(workspaceId, 'expenses'),
    },
    maintenance: {
      label: 'Maintenance',
      shortLabel: 'Requests',
      href: workspacePath(workspaceId, 'maintenance'),
    },
    assigned: {
      label: 'Assigned to me',
      shortLabel: 'Requests',
      href: workspacePath(workspaceId, 'maintenance'),
    },
    announcements: {
      label: 'Announcements',
      shortLabel: role === 'STAFF' ? 'News' : 'Community',
      href: workspacePath(workspaceId, 'announcements'),
    },
    polls: { label: 'Polls', shortLabel: 'Polls', href: workspacePath(workspaceId, 'polls') },
    activity: {
      label: 'Activity log',
      shortLabel: 'Activity',
      href: workspacePath(workspaceId, 'audit'),
    },
    account: { label: 'Profile and security', shortLabel: 'Account', href: PROFILE_PATH },
  };
  const item = items[key];
  return item ? { key, ...item } : null;
}

function toItems(keys: NavKey[], context: NavContext): NavItem[] {
  return keys.flatMap((key) => {
    const item = describe(key, context);
    return item ? [{ ...item, count: context.counts?.[key] }] : [];
  });
}

export function sidebarGroups(context: NavContext): NavGroup[] {
  return SIDEBAR_PLAN[context.role]
    .map((group) => ({ label: group.label, items: toItems(group.keys, context) }))
    .filter((group) => group.items.length > 0);
}

export function mobileTabs(context: NavContext): NavItem[] {
  return toItems(MOBILE_PLAN[context.role], context);
}

// Everything in the sidebar that is not already a bottom-bar slot, for the "More" sheet.
export function moreGroups(context: NavContext): NavGroup[] {
  const inTabs = new Set(MOBILE_PLAN[context.role]);
  return sidebarGroups(context)
    .map((group) => ({ ...group, items: group.items.filter((item) => !inTabs.has(item.key)) }))
    .filter((group) => group.items.length > 0);
}

/** The item a path belongs to: the longest matching href wins, the dashboard only matches exactly. */
export function activeNavKey(pathname: string, items: NavItem[]): NavKey | null {
  const matches = items.filter((item) =>
    item.key === 'dashboard' ? pathname === item.href : pathname.startsWith(item.href),
  );
  matches.sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.key ?? null;
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  ADMIN: 'Admin',
  TREASURER: 'Treasurer',
  STAFF: 'Staff',
  RESIDENT: 'Resident',
};
