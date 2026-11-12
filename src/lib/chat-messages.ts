import { z } from 'zod';
import type { ChatMessageKind } from '@/generated/prisma/client';

const MINUTE_MS = 60 * 1000;

export const EDIT_WINDOW_MS = 15 * MINUTE_MS;
export const DELETE_FOR_EVERYONE_WINDOW_MS = 60 * MINUTE_MS;
/** Like WhatsApp, a message can be forwarded to a handful of chats at once. */
export const FORWARD_MAX_CHATS = 5;
export const GROUP_DESCRIPTION_MAX_LENGTH = 500;
export const MESSAGE_PAGE_SIZE = 100;

type SentMessage = {
  kind: ChatMessageKind;
  authorId: string;
  createdAt: Date;
  deletedAt: Date | null;
};

function isOwnLive(message: SentMessage, viewerId: string) {
  return message.kind !== 'SYSTEM' && !message.deletedAt && message.authorId === viewerId;
}

function age(message: SentMessage, now: Date) {
  return now.getTime() - message.createdAt.getTime();
}

export function canEditMessage(message: SentMessage, viewerId: string, now: Date) {
  return (
    message.kind === 'TEXT' && isOwnLive(message, viewerId) && age(message, now) <= EDIT_WINDOW_MS
  );
}

export function canDeleteForEveryone(message: SentMessage, viewerId: string, now: Date) {
  return isOwnLive(message, viewerId) && age(message, now) <= DELETE_FOR_EVERYONE_WINDOW_MS;
}

const userIds = z.array(z.string()).min(1);

/** What a SYSTEM message records; stored as JSON, so it is validated whenever it is read. */
export const chatEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('created'), title: z.string() }),
  z.object({ type: z.literal('added'), userIds }),
  z.object({ type: z.literal('removed'), userIds }),
  z.object({ type: z.literal('left') }),
  z.object({ type: z.literal('renamed'), title: z.string() }),
  z.object({ type: z.literal('description') }),
  z.object({ type: z.literal('photo') }),
  z.object({ type: z.literal('photoRemoved') }),
]);

export type ChatEvent = z.infer<typeof chatEventSchema>;

export function parseChatEvent(value: unknown): ChatEvent | null {
  const parsed = chatEventSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type ChatEventText = {
  you: string;
  /** "you" as the object of a sentence ("Sara added you"). */
  youObject: string;
  someone: string;
  list: (names: string[]) => string;
  created: (actor: string, title: string) => string;
  added: (actor: string, people: string) => string;
  removed: (actor: string, people: string) => string;
  left: (actor: string) => string;
  renamed: (actor: string, title: string) => string;
  description: (actor: string) => string;
  photo: (actor: string) => string;
  photoRemoved: (actor: string) => string;
};

type EventContext = {
  actorId: string;
  viewerId: string;
  nameOf: (userId: string) => string | undefined;
  text: ChatEventText;
};

function personName(userId: string, context: EventContext, you: string) {
  if (userId === context.viewerId) {
    return you;
  }
  return context.nameOf(userId) ?? context.text.someone;
}

/** The sentence a group event reads as, from the viewer's side ("You added Sara"). */
export function describeChatEvent(event: ChatEvent, context: EventContext) {
  const { text } = context;
  const actor = personName(context.actorId, context, text.you);
  const people = (ids: string[]) =>
    text.list(ids.map((id) => personName(id, context, text.youObject)));
  switch (event.type) {
    case 'created':
      return text.created(actor, event.title);
    case 'added':
      return text.added(actor, people(event.userIds));
    case 'removed':
      return text.removed(actor, people(event.userIds));
    case 'left':
      return text.left(actor);
    case 'renamed':
      return text.renamed(actor, event.title);
    case 'description':
      return text.description(actor);
    case 'photo':
      return text.photo(actor);
    case 'photoRemoved':
      return text.photoRemoved(actor);
  }
}
