import type { ConversationKind } from '@/generated/prisma/client';

export const BUILDING_CHAT_KEY = 'building';
export const MESSAGE_MAX_LENGTH = 2000;
export const GROUP_TITLE_MAX_LENGTH = 60;
export const GROUP_MAX_MEMBERS = 50;
export const GROUP_PHOTO_FIELD = 'photo';

/** One direct chat per pair, whoever starts it. */
export function directChatKey(firstUserId: string, secondUserId: string) {
  return [firstUserId, secondUserId].sort().join(':');
}

type TitledChat = {
  kind: ConversationKind;
  title: string | null;
  participants: { userId: string; name: string }[];
};

type TitleText = { building: string; untitledGroup: string; formerMember: string };

export function chatTitle(chat: TitledChat, viewerId: string, text: TitleText) {
  if (chat.kind === 'BUILDING') {
    return text.building;
  }
  if (chat.kind === 'GROUP') {
    return chat.title?.trim() || text.untitledGroup;
  }
  const other = chat.participants.find((participant) => participant.userId !== viewerId);
  return other?.name ?? text.formerMember;
}

/** Messages from the same person within a few minutes read as one block. */
const GROUPING_WINDOW_MS = 5 * 60 * 1000;

type Sent = { authorId: string; createdAt: Date };

export function startsNewBlock(previous: Sent | undefined, current: Sent) {
  if (!previous || previous.authorId !== current.authorId) {
    return true;
  }
  return current.createdAt.getTime() - previous.createdAt.getTime() > GROUPING_WINDOW_MS;
}
