import 'server-only';
import { headers } from 'next/headers';
import { auth } from '@/server/auth/auth';
import { getMembership } from '@/server/services/workspace';

export async function getRouteMember(workspaceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return null;
  }
  return getMembership(workspaceId, session.user.id);
}
