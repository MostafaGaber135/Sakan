import type { ConversationKind } from '@/generated/prisma/client';
import { isMediaKind, mediaSummary } from './chat-media';

/** The longest message text a notification carries; phones cut it shorter anyway. */
const BODY_MAX_LENGTH = 180;

type NotificationText = {
  building: string;
  untitledGroup: string;
  location: string;
  media: { photo: string; video: string; voice: string; file: (name: string) => string };
  inChat: (author: string, text: string) => string;
};

type NewMessage = {
  chatKind: ConversationKind;
  chatTitle: string | null;
  authorName: string;
  kind: string;
  body: string;
  fileName: string | null;
};

function messageText(message: NewMessage, text: NotificationText) {
  if (message.kind === 'LOCATION') {
    return text.location;
  }
  if (!isMediaKind(message.kind)) {
    return message.body;
  }
  const label = mediaSummary(message.kind, message.fileName ?? '', text.media);
  return message.body ? `${label} · ${message.body}` : label;
}

function shortened(value: string) {
  return value.length > BODY_MAX_LENGTH ? `${value.slice(0, BODY_MAX_LENGTH - 1)}…` : value;
}

/** What a phone shows for a new message: who or which chat, and what was said. */
export function notificationContent(message: NewMessage, text: NotificationText) {
  const said = shortened(messageText(message, text));
  if (message.chatKind === 'DIRECT') {
    return { title: message.authorName, body: said };
  }
  const title =
    message.chatKind === 'BUILDING'
      ? text.building
      : message.chatTitle?.trim() || text.untitledGroup;
  return { title, body: text.inChat(message.authorName, said) };
}
