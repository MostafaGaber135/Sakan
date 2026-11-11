import 'server-only';
import { prisma } from '@/server/db';
import { getAvatarUrl } from '@/server/services/profile';
import type { ChatMessageRow } from '@/server/services/chat-messages';
import { startsNewBlock } from '@/lib/chat';
import { describeChatEvent, parseChatEvent, type ChatEvent } from '@/lib/chat-messages';
import { summarizeChatReactions, type ThreadMessage, type ThreadQuote } from '@/lib/chat-thread';
import { formatCairoDayMonthTime } from '@/lib/format';
import type { Dictionary, Locale } from '@/lib/i18n';
import { chatPhotoPath } from '@/lib/paths';
import type { ConversationKind } from '@/generated/prisma/client';
import type { ChatAvatarLook } from '@/components/chat/chat-avatar';

type ViewContext = { viewerId: string; locale: Locale; text: Dictionary['chat'] };

function eventPeople(event: ChatEvent | null) {
  return event && 'userIds' in event ? event.userIds : [];
}

/** Names for everyone a page's group events mention, including people who have since left. */
async function namesForEvents(rows: ChatMessageRow[]) {
  const ids = new Set<string>();
  for (const row of rows) {
    if (row.kind === 'SYSTEM') {
      ids.add(row.authorId);
      eventPeople(parseChatEvent(row.event)).forEach((id) => ids.add(id));
    }
  }
  if (ids.size === 0) {
    return new Map<string, string>();
  }
  const users = await prisma.user.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, name: true },
  });
  return new Map(users.map((user) => [user.id, user.name]));
}

function quoteOf(row: ChatMessageRow, text: Dictionary['chat']): ThreadQuote | null {
  const quoted = row.replyTo;
  if (!quoted) {
    return null;
  }
  const deleted = Boolean(quoted.deletedAt);
  return {
    id: quoted.id,
    authorName: quoted.author.name,
    text: deleted ? text.message.deleted : quoted.body,
    deleted,
  };
}

function systemTextOf(row: ChatMessageRow, names: Map<string, string>, context: ViewContext) {
  const event = parseChatEvent(row.event);
  if (row.kind !== 'SYSTEM' || !event) {
    return null;
  }
  return describeChatEvent(event, {
    actorId: row.authorId,
    viewerId: context.viewerId,
    nameOf: (userId) => names.get(userId),
    text: context.text.events,
  });
}

function toThreadMessage(
  row: ChatMessageRow,
  previous: ChatMessageRow | undefined,
  names: Map<string, string>,
  context: ViewContext,
): ThreadMessage {
  const isSystem = row.kind === 'SYSTEM';
  return {
    id: row.id,
    kind: row.kind,
    mine: row.authorId === context.viewerId,
    authorId: row.authorId,
    authorName: row.author.name,
    avatarUrl: getAvatarUrl(row.author),
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    time: formatCairoDayMonthTime(row.createdAt, context.locale),
    startsBlock: isSystem || previous?.kind === 'SYSTEM' || startsNewBlock(previous, row),
    edited: Boolean(row.editedAt),
    deleted: Boolean(row.deletedAt),
    forwarded: row.forwarded,
    starred: row.stars.length > 0,
    replyTo: quoteOf(row, context.text),
    reactions: summarizeChatReactions(
      row.reactions.map((reaction) => ({
        emoji: reaction.emoji,
        userId: reaction.userId,
        userName: reaction.user.name,
      })),
      context.viewerId,
    ),
    systemText: systemTextOf(row, names, context),
  };
}

export async function toThread(rows: ChatMessageRow[], context: ViewContext) {
  const names = await namesForEvents(rows);
  return rows.map((row, index) => toThreadMessage(row, rows[index - 1], names, context));
}

type AvatarChat = { id: string; kind: ConversationKind; photoPathname: string | null };
type Person = { id: string; name: string; avatarPathname: string | null; updatedAt: Date };

/** How a chat looks in lists and headers: the other person, the group photo, or an icon. */
export function chatAvatar(
  workspaceId: string,
  chat: AvatarChat,
  title: string,
  otherPerson: Person | undefined,
): ChatAvatarLook {
  if (chat.kind === 'DIRECT') {
    return { kind: 'person', name: title, src: otherPerson ? getAvatarUrl(otherPerson) : null };
  }
  if (chat.kind === 'GROUP') {
    const src = chat.photoPathname ? chatPhotoPath(workspaceId, chat.id, chat.photoPathname) : null;
    return { kind: 'group', name: title, src };
  }
  return { kind: 'building', name: title, src: null };
}
