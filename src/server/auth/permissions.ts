import 'server-only';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { requireUser } from './session';
import { getMembership } from '@/server/services/workspace';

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