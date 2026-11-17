import { canDeleteForEveryone, canEditMessage } from '@/lib/chat-messages';
import type { MediaKind } from '@/lib/chat-media';

/** Built on the server, read by client components. */
export type ThreadReaction = { emoji: string; count: number; mine: boolean; names: string[] };

export type ThreadQuote = { id: string; authorName: string; text: string; deleted: boolean };

export type ThreadLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  mapUrl: string;
};

export type ThreadMedia = {
  kind: MediaKind;
  url: string;
  downloadUrl: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
};

export type ThreadMessage = {
  id: string;
  kind: 'TEXT' | 'SYSTEM' | 'LOCATION' | MediaKind;
  mine: boolean;
  authorId: string;
  authorName: string;
  avatarUrl: string | null;
  body: string;
  /** ISO time, so the client can tell when editing and deleting for everyone run out. */
  createdAt: string;
  time: string;
  startsBlock: boolean;
  edited: boolean;
  deleted: boolean;
  forwarded: boolean;
  starred: boolean;
  replyTo: ThreadQuote | null;
  media: ThreadMedia | null;
  location: ThreadLocation | null;
  reactions: ThreadReaction[];
  systemText: string | null;
  /** Shown before the server has confirmed it. */
  sending?: boolean;
};

export type ThreadPage = { messages: ThreadMessage[]; hasOlder: boolean };

type ReactionRow = { emoji: string; userId: string; userName: string };

export function summarizeChatReactions(rows: ReactionRow[], viewerId: string): ThreadReaction[] {
  const byEmoji = new Map<string, ThreadReaction>();
  for (const row of rows) {
    const entry = byEmoji.get(row.emoji) ?? { emoji: row.emoji, count: 0, mine: false, names: [] };
    entry.count += 1;
    entry.mine ||= row.userId === viewerId;
    entry.names.push(row.userName);
    byEmoji.set(row.emoji, entry);
  }
  return [...byEmoji.values()];
}

export function myReaction(reactions: ThreadReaction[]) {
  return reactions.find((reaction) => reaction.mine)?.emoji ?? null;
}

const VIEWER = 'viewer';
const OTHER = 'other';

/** What the viewer can still do right now; the server checks again anyway. */
export function threadPermissions(message: ThreadMessage, now: Date) {
  const sent = {
    kind: message.kind,
    authorId: message.mine ? VIEWER : OTHER,
    createdAt: new Date(message.createdAt),
    deletedAt: message.deleted ? new Date(message.createdAt) : null,
  };
  const live = message.kind !== 'SYSTEM' && !message.deleted && !message.sending;
  return {
    canReact: live,
    canReply: live,
    canForward: live,
    canStar: live,
    canEdit: !message.sending && canEditMessage(sent, VIEWER, now),
    canDeleteForEveryone: !message.sending && canDeleteForEveryone(sent, VIEWER, now),
  };
}

export function messageElementId(messageId: string) {
  return `message-${messageId}`;
}
