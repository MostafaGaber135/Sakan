import 'server-only';
import { getRouteSession } from '@/server/auth/session';
import { getMembership } from '@/server/services/workspace';

/** The membership, null for a stranger, or the response that refuses a demo visitor's write. */
export async function getRouteMember(request: Request, workspaceId: string) {
  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return null;
  }
  return getMembership(workspaceId, session.user.id);
}
