import { getRouteSession } from '@/server/auth/session';
import { findMediaForMember } from '@/server/services/chat-media';
import { readFilePart } from '@/server/storage';
import { notFoundResponse } from '@/server/http';
import { contentDisposition, servesInline } from '@/lib/chat-media';

const MEDIA_CACHE_CONTROL = 'private, max-age=86400';
const DOWNLOAD_TYPE = 'application/octet-stream';
const PDF_TYPE = 'application/pdf';
const PARTIAL_CONTENT = 206;

type RouteContext = {
  params: Promise<{ workspaceId: string; chatId: string; messageId: string }>;
};

function headersFor(
  media: { contentType: string; fileName: string },
  inline: boolean,
  part: { contentRange: string | null; contentLength: string | null },
) {
  const headers = new Headers({
    'Content-Type': inline ? media.contentType : DOWNLOAD_TYPE,
    'Content-Disposition': contentDisposition(media.fileName, inline),
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': MEDIA_CACHE_CONTROL,
    'Accept-Ranges': 'bytes',
  });
  // Uploaded files never get to run as pages here; PDFs are left out because a sandbox blocks
  // the browser's own PDF viewer.
  if (media.contentType !== PDF_TYPE) {
    headers.set('Content-Security-Policy', "sandbox; default-src 'none'");
  }
  if (part.contentLength) {
    headers.set('Content-Length', part.contentLength);
  }
  if (part.contentRange) {
    headers.set('Content-Range', part.contentRange);
  }
  return headers;
}

export async function GET(request: Request, { params }: RouteContext) {
  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return notFoundResponse();
  }
  const { workspaceId, chatId, messageId } = await params;
  const media = await findMediaForMember(workspaceId, chatId, messageId, session.user.id);
  if (!media) {
    return notFoundResponse();
  }

  const part = await readFilePart(media.pathname, request.headers.get('range'));
  if (!part) {
    return notFoundResponse();
  }
  const download = new URL(request.url).searchParams.has('download');
  const inline = !download && servesInline(media.contentType);
  return new Response(part.stream, {
    status: part.contentRange ? PARTIAL_CONTENT : 200,
    headers: headersFor(media, inline, part),
  });
}
