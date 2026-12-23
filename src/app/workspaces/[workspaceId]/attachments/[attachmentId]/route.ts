import { getRouteMember } from '@/server/auth/route-member';
import { getViewableAttachment } from '@/server/services/attachment';
import { readFile } from '@/server/storage';
import { notFoundResponse, privateFileResponse } from '@/server/http';

const ATTACHMENT_CACHE_CONTROL = 'private, no-store';

type RouteContext = {
  params: Promise<{ workspaceId: string; attachmentId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { workspaceId, attachmentId } = await params;

  const membership = await getRouteMember(request, workspaceId);
  if (membership instanceof Response) {
    return membership;
  }
  if (!membership) {
    return notFoundResponse();
  }

  const attachment = await getViewableAttachment(
    workspaceId,
    { userId: membership.userId, role: membership.role },
    attachmentId,
  );
  if (!attachment) {
    return notFoundResponse();
  }

  const file = await readFile(attachment.pathname);
  if (!file) {
    return notFoundResponse();
  }

  return privateFileResponse(file.stream, attachment.contentType, ATTACHMENT_CACHE_CONTROL);
}
