// Guards for pages and actions that need workspace membership or a permission.
// `requireMember` returns 404 to non-members; `requirePermission` throws for missing permissions.
import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { requireUser } from './session';
import { getMembership } from '@/server/services/workspace';
import { can, type Permission } from '@/lib/permissions';

export const requireMember = cache(async (workspaceId: string) => {
  const user = await requireUser();
  const membership = await getMembership(workspaceId, user.id);

  if (!membership) {
    notFound();
  }

  return {
    user,
    membership,
    workspace: membership.workspace,
  };
});

export async function requirePermission(workspaceId: string, permission: Permission) {
  const context = await requireMember(workspaceId);

  if (!can(context.membership.role, permission)) {
    throw new Error('Forbidden');
  }

  return context;
}
