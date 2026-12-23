import { getRouteSession } from '@/server/auth/session';
import { latestChatActivity, recordSeen } from '@/server/services/chat';
import { unauthorizedResponse } from '@/server/http';

type RouteContext = {
  params: Promise<{ workspaceId: string }>;
};

/** Open chat pages poll this and only re-render when it changes. */
export async function GET(request: Request, { params }: RouteContext) {
  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return unauthorizedResponse();
  }

  const { workspaceId } = await params;
  const [latest] = await Promise.all([
    latestChatActivity(workspaceId, session.user.id),
    recordSeen(session.user.id),
  ]);
  return Response.json(
    { latest: latest?.toISOString() ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
