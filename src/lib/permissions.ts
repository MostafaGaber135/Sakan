import type { MemberRole } from '@/generated/prisma/client';

const ROLE_PERMISSIONS = {
  'workspace:update': ['ADMIN'],
  'members:invite': ['ADMIN'],
  'members:remove': ['ADMIN'],
} satisfies Record<string, MemberRole[]>;

export type Permission = keyof typeof ROLE_PERMISSIONS;

export function can(role: MemberRole, permission: Permission): boolean {
  const allowedRoles: readonly MemberRole[] = ROLE_PERMISSIONS[permission];
  return allowedRoles.includes(role);
}