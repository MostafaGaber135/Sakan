import type { MemberRole } from '@/generated/prisma/client';
import { PROFILE_PATH, unitStatementPath, workspacePath } from '@/lib/paths';
import { en, type Dictionary } from '@/lib/i18n/dictionaries/en';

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
  | 'chat'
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

type GroupKey = keyof Dictionary['nav']['groups'];

type GroupPlan = { group?: GroupKey; keys: NavKey[] };

const SIDEBAR_PLAN: Record<MemberRole, GroupPlan[]> = {
  ADMIN: [
    { keys: ['dashboard'] },
    { group: 'building', keys: ['members', 'units'] },
    { group: 'money', keys: ['finance', 'expenses'] },
    { group: 'community', keys: ['maintenance', 'announcements', 'polls', 'chat'] },
    { group: 'admin', keys: ['activity'] },
  ],
  TREASURER: [
    { keys: ['dashboard'] },
    { group: 'building', keys: ['units'] },
    { group: 'money', keys: ['finance', 'expenses'] },
    { group: 'community', keys: ['maintenance', 'announcements', 'polls', 'chat'] },
  ],
  STAFF: [
    { keys: ['dashboard'] },
    { group: 'work', keys: ['assigned'] },
    { group: 'community', keys: ['announcements', 'chat'] },
  ],
  RESIDENT: [
    { keys: ['dashboard', 'myUnit'] },
    { group: 'money', keys: ['expenses'] },
    { group: 'community', keys: ['maintenance', 'announcements', 'polls', 'chat'] },
  ],
};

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
  dictionary?: Dictionary;
};

function describe(key: NavKey, context: NavContext): Omit<NavItem, 'count'> | null {
  const { workspaceId, role, myUnit } = context;
  const nav = (context.dictionary ?? en).nav;
  const items: Record<NavKey, Omit<NavItem, 'key' | 'count'> | null> = {
    dashboard: {
      label: role === 'RESIDENT' ? nav.home : nav.dashboard,
      shortLabel: nav.home,
      href: workspacePath(workspaceId),
    },
    members: {
      label: nav.members,
      shortLabel: nav.members,
      href: workspacePath(workspaceId, 'members'),
    },
    units: { label: nav.units, shortLabel: nav.units, href: workspacePath(workspaceId, 'units') },
    myUnit: myUnit
      ? {
          label: nav.myUnit(myUnit.number),
          shortLabel: nav.myUnitShort,
          href: unitStatementPath(workspaceId, myUnit.id),
        }
      : null,
    finance: {
      label: nav.finance,
      shortLabel: nav.financeShort,
      href: workspacePath(workspaceId, 'finance'),
    },
    expenses: {
      label: nav.expenses,
      shortLabel: nav.expenses,
      href: workspacePath(workspaceId, 'expenses'),
    },
    maintenance: {
      label: nav.maintenance,
      shortLabel: nav.requestsShort,
      href: workspacePath(workspaceId, 'maintenance'),
    },
    assigned: {
      label: nav.assigned,
      shortLabel: nav.requestsShort,
      href: workspacePath(workspaceId, 'maintenance'),
    },
    announcements: {
      label: nav.announcements,
      shortLabel: role === 'STAFF' ? nav.newsShort : nav.communityShort,
      href: workspacePath(workspaceId, 'announcements'),
    },
    polls: { label: nav.polls, shortLabel: nav.polls, href: workspacePath(workspaceId, 'polls') },
    chat: { label: nav.chat, shortLabel: nav.chat, href: workspacePath(workspaceId, 'chat') },
    activity: {
      label: nav.activity,
      shortLabel: nav.activityShort,
      href: workspacePath(workspaceId, 'audit'),
    },
    account: { label: nav.account, shortLabel: nav.accountShort, href: PROFILE_PATH },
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
    .map((plan) => ({
      label: plan.group && (context.dictionary ?? en).nav.groups[plan.group],
      items: toItems(plan.keys, context),
    }))
    .filter((group) => group.items.length > 0);
}

export function mobileTabs(context: NavContext): NavItem[] {
  return toItems(MOBILE_PLAN[context.role], context);
}

export function moreGroups(context: NavContext): NavGroup[] {
  const inTabs = new Set(MOBILE_PLAN[context.role]);
  return sidebarGroups(context)
    .map((group) => ({ ...group, items: group.items.filter((item) => !inTabs.has(item.key)) }))
    .filter((group) => group.items.length > 0);
}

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
