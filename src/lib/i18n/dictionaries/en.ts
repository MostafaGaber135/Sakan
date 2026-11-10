import type { MemberRole } from '@/generated/prisma/client';

const roles: Record<MemberRole, string> = {
  ADMIN: 'Admin',
  TREASURER: 'Treasurer',
  STAFF: 'Staff',
  RESIDENT: 'Resident',
};

export const en = {
  common: {
    back: 'Back',
    backToWorkspaces: 'Back to workspaces',
    search: 'Search',
    searchPlaceholder: 'Search units, people, requests',
    cancel: 'Cancel',
    save: 'Save',
    send: 'Send',
    loading: 'Loading',
    unread: 'Unread',
  },
  roles,
  nav: {
    groups: {
      building: 'Building',
      money: 'Money',
      community: 'Community',
      admin: 'Admin',
      work: 'Work',
    },
    home: 'Home',
    dashboard: 'Dashboard',
    members: 'Members',
    units: 'Units',
    myUnit: (number: string) => `My unit · ${number}`,
    myUnitShort: 'My unit',
    finance: 'Finance',
    financeShort: 'Money',
    expenses: 'Expenses',
    maintenance: 'Maintenance',
    requestsShort: 'Requests',
    assigned: 'Assigned to me',
    announcements: 'Announcements',
    newsShort: 'News',
    communityShort: 'Community',
    polls: 'Polls',
    chat: 'Chat',
    activity: 'Activity log',
    activityShort: 'Activity',
    account: 'Profile and security',
    accountShort: 'Account',
    more: 'More',
    workspace: 'Workspace',
    current: 'Current',
    allWorkspaces: 'All workspaces',
    createWorkspace: 'Create workspace',
    signedInAs: (role: string) => `Signed in as ${role}`,
  },
  shell: {
    unitCount: (count: number) => (count === 1 ? '1 unit' : `${count} units`),
    unitNumbers: (numbers: string) => `Unit ${numbers}`,
  },
  accountMenu: {
    open: 'Account menu',
    profile: 'Profile and security',
    theme: 'Theme',
    language: 'Language',
    signOut: 'Sign out',
    switchWorkspace: 'Switch workspace',
    accountSection: 'Account',
  },
  theme: { light: 'Light', dark: 'Dark', system: 'System' },
  reactions: {
    add: 'Add a reaction',
    summary: (emoji: string, count: number, mine: boolean) =>
      mine ? `${emoji} ${count}, including you` : `${emoji} ${count}`,
  },
  comments: {
    addEmoji: 'Add an emoji',
  },
  notifications: {
    title: 'Notifications',
    bell: (unread: number) => (unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'),
    unreadCount: (unread: number) => `${unread} unread`,
    newCount: (unread: number) => `${unread} new`,
    caughtUp: 'You are all caught up.',
    markAllRead: 'Mark all as read',
    emptyTitle: 'No notifications yet',
    emptyBody:
      "You'll hear here when someone reports, assigns, updates or comments on a maintenance request you're part of.",
    loading: 'Loading notifications',
  },
};

export type Dictionary = typeof en;
