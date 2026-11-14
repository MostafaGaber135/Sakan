import 'server-only';
import Pusher from 'pusher';
import { chatAudience } from '@/server/services/chat';
import {
  CHATS_CHANGED_EVENT,
  chatChannel,
  TYPING_EVENT,
  userChannel,
} from '@/lib/realtime-channels';

/** Pusher accepts up to this many channels in one trigger. */
const CHANNELS_PER_TRIGGER = 100;

export type RealtimeConfig = { key: string; cluster: string };

function readConfig() {
  const appId = process.env.PUSHER_APP_ID;
  const secret = process.env.PUSHER_SECRET;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  return appId && secret && key && cluster ? { appId, secret, key, cluster } : null;
}

let client: Pusher | null | undefined;

/** The Pusher client, or null when the keys are not set and chats fall back to polling. */
export function getPusher() {
  if (client === undefined) {
    const config = readConfig();
    client = config ? new Pusher({ ...config, useTLS: true }) : null;
  }
  return client;
}

/** The public half of the configuration, for the browser to connect with. */
export function realtimeConfig(): RealtimeConfig | null {
  const config = readConfig();
  return config ? { key: config.key, cluster: config.cluster } : null;
}

async function trigger(channels: string[], event: string, data: unknown, socketId?: string) {
  const pusher = getPusher();
  if (!pusher) {
    return;
  }
  for (let start = 0; start < channels.length; start += CHANNELS_PER_TRIGGER) {
    const batch = channels.slice(start, start + CHANNELS_PER_TRIGGER);
    await pusher.trigger(batch, event, data, socketId ? { socket_id: socketId } : undefined);
  }
}

/** Realtime is a convenience: a failure is logged, never passed on to the person's action. */
async function safely(task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    console.error('[realtime] publish failed', error);
  }
}

type ChangeOptions = { alsoNotify?: string[]; except?: string };

/** Tells everyone in a chat (and anyone just removed from it) to refresh their open chat pages. */
export async function announceChatChange(chatId: string, options: ChangeOptions = {}) {
  if (!getPusher()) {
    return;
  }
  await safely(async () => {
    const people = new Set([...(await chatAudience(chatId)), ...(options.alsoNotify ?? [])]);
    if (options.except) {
      people.delete(options.except);
    }
    await trigger([...people].map(userChannel), CHATS_CHANGED_EVENT, { chatId });
  });
}

/** Shows "is typing" to the others who have the chat open; never echoed to the typist. */
export async function announceTyping(
  chatId: string,
  person: { id: string; name: string },
  socketId: string | undefined,
) {
  await safely(() =>
    trigger(
      [chatChannel(chatId)],
      TYPING_EVENT,
      { userId: person.id, name: person.name },
      socketId,
    ),
  );
}
