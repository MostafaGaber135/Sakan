import { getRouteSession } from '@/server/auth/session';
import { getViewableGroupPhoto } from '@/server/services/chat-groups';
import { readFile } from '@/server/storage';
import { notFoundResponse, privateFileResponse } from '@/server/http';

/** The query is the version, so a new photo gets a new URL. */
const PHOTO_CACHE_CONTROL = 'private, max-age=86400';

type RouteContext = {
  params: Promise<{ workspaceId: string; chatId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return notFoundResponse();
  }

  const { workspaceId, chatId } = await params;
  const pathname = await getViewableGroupPhoto(workspaceId, chatId, session.user.id);
  if (!pathname) {
    return notFoundResponse();
  }

  const file = await readFile(pathname);
  if (!file) {
    return notFoundResponse();
  }
  return privateFileResponse(file.stream, file.contentType, PHOTO_CACHE_CONTROL);
}
