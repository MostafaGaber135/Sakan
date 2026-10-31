import { headers } from 'next/headers';
import { auth } from '@/server/auth/auth';
import { getMembership } from '@/server/services/workspace';
import { getViewableAttachment } from '@/server/services/attachment';
import { readFile } from '@/server/storage';

type RouteContext = {
  params: Promise<{ workspaceId: string; attachmentId: string }>;
};

function notFound() {
  return new Response('Not found', { status: 404 });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { workspaceId, attachmentId } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return notFound();
  }

  const membership = await getMembership(workspaceId, session.user.id);
  if (!membership) {
    return notFound();
  }

  const attachment = await getViewableAttachment(
    workspaceId,
    { userId: membership.userId, role: membership.role },
    attachmentId,
  );
  if (!attachment) {
    return notFound();
  }

  const file = await readFile(attachment.pathname);
  if (!file) {
    return notFound();
  }

  return new Response(file.stream, {
    headers: {
      'Content-Type': attachment.contentType,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store',
    },
  });
}