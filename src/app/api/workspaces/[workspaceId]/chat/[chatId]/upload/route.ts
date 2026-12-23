import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { getRouteSession } from '@/server/auth/session';
import { findChatForMember } from '@/server/services/chat';
import { checkRateLimits } from '@/server/rate-limit';
import { unauthorizedResponse } from '@/server/http';
import { rateLimitCheck } from '@/lib/rate-limits';
import { isChatMediaPath, isMediaKind, MEDIA_RULES } from '@/lib/chat-media';

type RouteContext = {
  params: Promise<{ workspaceId: string; chatId: string }>;
};

/** The client only learns the upload was refused, not why. */
class UploadRefused extends Error {}

function kindFromPayload(payload: string | null) {
  try {
    const kind: unknown = payload ? JSON.parse(payload).kind : null;
    return typeof kind === 'string' && isMediaKind(kind) ? kind : null;
  } catch {
    return null;
  }
}

/**
 * Lets the browser upload straight to storage, but only into this chat's folder and within the size
 * and type limits.
 */
export async function POST(request: Request, { params }: RouteContext) {
  const session = await getRouteSession(request);
  if (session instanceof Response) {
    return session;
  }
  if (!session) {
    return unauthorizedResponse();
  }
  const { workspaceId, chatId } = await params;
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const kind = kindFromPayload(clientPayload);
        const chat = await findChatForMember(workspaceId, chatId, session.user.id);
        const limited = await checkRateLimits([rateLimitCheck('upload', session.user.id)]);
        if (!kind || !chat || limited || !isChatMediaPath(chatId, pathname)) {
          throw new UploadRefused();
        }
        const rule = MEDIA_RULES[kind];
        return {
          allowedContentTypes: [...rule.contentTypes],
          maximumSizeInBytes: rule.maxBytes,
          addRandomSuffix: false,
          allowOverwrite: false,
        };
      },
      // The chat page creates the message after the upload, once the file is checked.
      onUploadCompleted: async () => undefined,
    });
    return Response.json(result);
  } catch (error) {
    if (error instanceof UploadRefused) {
      return Response.json({ error: 'Upload refused.' }, { status: 400 });
    }
    throw error;
  }
}
