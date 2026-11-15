/** Realtime channel names, shared by the server that publishes and the browser that listens. */

const USER_PREFIX = 'private-user-';
const CHAT_PREFIX = 'private-chat-';
const PRESENCE_PREFIX = 'presence-workspace-';

export const CHATS_CHANGED_EVENT = 'chats-changed';
export const TYPING_EVENT = 'typing';

/** Tells one person that something in their chats changed, so their open pages refresh. */
export function userChannel(userId: string) {
  return `${USER_PREFIX}${userId}`;
}

/** Carries "is typing" for everyone who has the chat open. */
export function chatChannel(chatId: string) {
  return `${CHAT_PREFIX}${chatId}`;
}

/** Who in the building has the app open right now. */
export function presenceChannel(workspaceId: string) {
  return `${PRESENCE_PREFIX}${workspaceId}`;
}

export type ParsedChannel =
  | { type: 'user'; id: string }
  | { type: 'chat'; id: string }
  | { type: 'presence'; id: string }
  | null;

export function parseChannel(name: string): ParsedChannel {
  const kinds = [
    ['user', USER_PREFIX],
    ['chat', CHAT_PREFIX],
    ['presence', PRESENCE_PREFIX],
  ] as const;
  for (const [type, prefix] of kinds) {
    const id = name.startsWith(prefix) ? name.slice(prefix.length) : '';
    // Sign-in issues mixed-case user ids; the app's own records use lowercase ones.
    if (/^[A-Za-z0-9]{10,40}$/.test(id)) {
      return { type, id };
    }
  }
  return null;
}
