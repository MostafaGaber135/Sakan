import type { MemberRole } from '@/generated/prisma/client';

const days = (count: number) => (count === 1 ? '1 day' : `${count} days`);
const people = (count: number) => (count === 1 ? '1 person has' : `${count} people have`);

export const members = {
  title: 'Members',
  description: (count: number, place: string) =>
    `${people(count)} access to ${place}. Residents are linked to units from Units.`,
  invite: 'Invite member',
  viewsLabel: 'Members views',
  membersTab: 'Members',
  invitationsTab: 'Pending invitations',
  searchPlaceholder: 'Search by name or email',
  searchLabel: 'Search members',
  filterByRole: 'Filter by role',
  all: 'All',
  nounMembers: 'members',
  nounInvitations: 'invitations',
  unitLabel: (number: string, type: string) => `${number} · ${type.toLowerCase()}`,
  table: {
    name: 'Name',
    role: 'Role',
    units: 'Units',
    joined: 'Joined',
    actions: 'Actions',
    you: ' (you)',
    roleOf: (name: string) => `Role of ${name}`,
  },
  menu: {
    actionsFor: (name: string) => `Actions for ${name}`,
    assignedRequests: 'Assigned requests',
    viewActivity: 'View activity',
    remove: 'Remove from workspace',
    confirmTitle: (name: string) => `Remove ${name}?`,
    confirmBody: (workspace: string) =>
      `They'll lose access to ${workspace} right away. Their payments, comments and history stay.`,
    confirmLabel: 'Remove member',
  },
  lastAdminBody: (workspace: string) =>
    `You're the only admin of ${workspace}. Make someone else an admin before changing your own role.`,
  invitations: {
    emptyTitle: 'No pending invitations',
    emptyBody: 'People you invite show up here until they join.',
    email: 'Email',
    role: 'Role',
    invitedBy: 'Invited by',
    expires: 'Expires',
    actions: 'Actions',
    expired: 'Expired',
    inDays: (count: number) => `in ${days(count)}`,
    sendAgain: 'Send again',
    delete: 'Delete',
    copied: 'Copied',
    copyLink: 'Copy link',
    resend: 'Resend',
    revoke: 'Revoke',
  },
  inviteDialog: {
    title: 'Invite member',
    description: (validFor: number) =>
      `They'll get an email with a link that expires in ${days(validFor)}.`,
    email: 'Email',
    role: 'Role',
    submit: 'Send invitation',
    sent: 'Invitation sent',
    roleHelp: {
      ADMIN: 'Admins manage everything, including members and the activity log.',
      TREASURER: 'Treasurers manage fees, payments and expenses.',
      STAFF: 'Staff see and work on maintenance requests.',
      RESIDENT: 'Residents see their units, balance and statement.',
    } as Record<MemberRole, string>,
  },
};
