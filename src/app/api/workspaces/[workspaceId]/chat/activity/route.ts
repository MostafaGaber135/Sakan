import { getSession } from '@/server/auth/session';
import { latestChatActivity, recordSeen } from '@/server/services/chat';
import { unauthorizedResponse } from '@/server/http';

type RouteContext = {
  params: Promise<{ workspaceId: string }>;
};

/** Polled by an open chat page; the page re-renders only when this value changes. */
export async function GET(_request: Request, { params }: RouteContext) {
  const session = await getSession();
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
