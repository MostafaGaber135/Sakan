// The signed-in member of a workspace for route handlers, which answer 404 instead of redirecting.
// Returns null for signed-out visitors and non-members alike, so neither learns the workspace exists.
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
