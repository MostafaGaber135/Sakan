import { headers } from 'next/headers';
import { auth } from '@/server/auth/auth';
import { getViewableAvatar } from '@/server/services/profile';
import { readFile } from '@/server/storage';

type RouteContext = {
  params: Promise<{ userId: string }>;
};

function notFound() {
  return new Response('Not found', { status: 404 });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { userId } = await params;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return notFound();
  }

  const pathname = await getViewableAvatar(session.user.id, userId);
  if (!pathname) {
    return notFound();
  }

  const file = await readFile(pathname);
  if (!file) {
    return notFound();
  }

  return new Response(file.stream, {
    headers: {
      'Content-Type': file.contentType,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, max-age=86400',
    },
  });
}
