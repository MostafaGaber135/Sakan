import { getSession } from '@/server/auth/session';
import { getPusher } from '@/server/realtime';
import { findChatWorkspaceForMember } from '@/server/services/chat';
import { getMembership } from '@/server/services/workspace';
import { notFoundResponse, unauthorizedResponse } from '@/server/http';
import { parseChannel } from '@/lib/realtime-channels';

const FORBIDDEN = 403;

type Viewer = { id: string; name: string };

/** Whether this person may listen on the channel; their own updates, their chats, their buildings. */
async function mayJoin(channelName: string, viewer: Viewer) {
  const channel = parseChannel(channelName);
  if (!channel) {
    return false;
  }
  switch (channel.type) {
    case 'user':
      return channel.id === viewer.id;
    case 'chat':
      return (await findChatWorkspaceForMember(channel.id, viewer.id)) !== null;
    case 'presence':
      return (await getMembership(channel.id, viewer.id)) !== null;
  }
}

/** Signs the browser's subscription to a private or presence channel, after checking access. */
export async function POST(request: Request) {
  const pusher = getPusher();
  if (!pusher) {
    return notFoundResponse();
  }
  const session = await getSession();
  if (!session) {
    return unauthorizedResponse();
  }

  const form = await request.formData();
  const socketId = String(form.get('socket_id') ?? '');
  const channelName = String(form.get('channel_name') ?? '');
  const viewer = { id: session.user.id, name: session.user.name };
  if (!socketId || !(await mayJoin(channelName, viewer))) {
    return new Response('Forbidden', { status: FORBIDDEN });
  }

  const presence = channelName.startsWith('presence-')
    ? { user_id: viewer.id, user_info: { name: viewer.name } }
    : undefined;
  return Response.json(pusher.authorizeChannel(socketId, channelName, presence));
}
