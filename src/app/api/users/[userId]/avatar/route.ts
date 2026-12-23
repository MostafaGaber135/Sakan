import { getRouteSession } from '@/server/auth/session';
import { getViewableAvatar } from '@/server/services/profile';
import { readFile } from '@/server/storage';
import { notFoundResponse, privateFileResponse } from '@/server/http';

const AVATAR_CACHE_CONTROL = 'private, max-age=86400';

type RouteContext = {
  params: Promise<{ userId: string }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { userId } = await params;

  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return notFoundResponse();
  }

  const pathname = await getViewableAvatar(session.user.id, userId);
  if (!pathname) {
    return notFoundResponse();
  }

  const file = await readFile(pathname);
  if (!file) {
    return notFoundResponse();
  }

  return privateFileResponse(file.stream, file.contentType, AVATAR_CACHE_CONTROL);
}
