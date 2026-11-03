// The role-to-permission table for workspace members.
// Ask `can(role, permission)`; add a permission here instead of comparing roles in code.
import type { MemberRole } from '@/generated/prisma/client';

export const MEMBER_ROLES = [
  'ADMIN',
  'TREASURER',
  'STAFF',
  'RESIDENT',
] as const satisfies readonly MemberRole[];

const ROLE_PERMISSIONS = {
  'workspace:update': ['ADMIN'],
  'members:invite': ['ADMIN'],
  'members:update-role': ['ADMIN'],
  'members:remove': ['ADMIN'],
  'buildings:manage': ['ADMIN'],
  'units:manage': ['ADMIN'],
  'residents:manage': ['ADMIN'],
  'fees:manage': ['ADMIN', 'TREASURER'],
  'payments:record': ['ADMIN', 'TREASURER'],
  'expenses:manage': ['ADMIN', 'TREASURER'],
  'maintenance:view-all': ['ADMIN', 'STAFF'],
  'maintenance:manage': ['ADMIN'],
  'announcements:manage': ['ADMIN'],
  'polls:manage': ['ADMIN'],
  'audit:view': ['ADMIN'],
} satisfies Record<string, MemberRole[]>;

export type Permission = keyof typeof ROLE_PERMISSIONS;

export function can(role: MemberRole, permission: Permission): boolean {
  const allowedRoles: readonly MemberRole[] = ROLE_PERMISSIONS[permission];
  return allowedRoles.includes(role);
}
