'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { announceChatChange, announceTyping } from '@/server/realtime';
import { pushNewMessage } from '@/server/push';
import { notFound, redirect } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { checkRateLimits } from '@/server/rate-limit';
import { getDictionary, getLocale } from '@/server/i18n';
import { toThread } from '@/server/chat-view';
import { rateLimitCheck } from '@/lib/rate-limits';
import {
  chatMessageSchema,
  editMessageSchema,
  locationMessageSchema,
  type LocationMessageInput,
  mediaMessageSchema,
  type MediaMessageInput,
} from '@/lib/validators/chat';
import { sendMediaMessage } from '@/server/services/chat-media';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { chatPath, chatStarredPath, workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import type { ThreadPage } from '@/lib/chat-thread';
import { findChatForMember, startDirectChat } from '@/server/services/chat';
import {
  deleteMessageForEveryone,
  deleteMessageForMe,
  editMessage,
  forwardMessage,
  listMessages,
  reactToMessage,
  sendLocationMessage,
  sendMessage,
  toggleStar,
} from '@/server/services/chat-messages';

/** The signed-in member, and the chat when they may read it; a 404 otherwise. */
async function requireChat(workspaceId: string, chatId: string) {
  const { user } = await requireMember(workspaceId);
  const chat = await findChatForMember(workspaceId, chatId, user.id);
  if (!chat) {
    notFound();
  }
  return { user, chat };
}

async function messageRateLimit(userId: string) {
  return checkRateLimits([rateLimitCheck('chatMessage', userId)]);
}

/** Re-renders the chat for the person who acted, and tells everyone else in it right after. */
function publishChat(workspaceId: string, chatId: string, newMessageId?: string) {
  refreshChat(workspaceId, chatId);
  after(async () => {
    await announceChatChange(chatId);
    if (newMessageId) {
      await pushNewMessage(newMessageId);
    }
  });
}

function refreshChat(workspaceId: string, chatId: string) {
  revalidatePath(chatPath(workspaceId, chatId));
}

export async function sendMessageAction(
  workspaceId: string,
  chatId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const input = parseFormData(chatMessageSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const limited = await messageRateLimit(user.id);
  if (limited) {
    return { error: limited };
  }

  const { body, replyToId } = input.value;
  const result = await tryDomainOperation(() => sendMessage(chatId, user.id, body, replyToId));
  if (!result.ok) {
    return result.state;
  }
  publishChat(workspaceId, chatId, result.value.id);
  return { success: true };
}

/** Turns a file the browser already uploaded into a message, after the server checks it. */
export async function sendMediaMessageAction(
  workspaceId: string,
  chatId: string,
  input: MediaMessageInput,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const parsed = mediaMessageSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'This file type or size is not allowed.' };
  }
  const limited = await messageRateLimit(user.id);
  if (limited) {
    return { error: limited };
  }
  const result = await tryDomainOperation(() => sendMediaMessage(chatId, user.id, parsed.data));
  if (!result.ok) {
    return result.state;
  }
  publishChat(workspaceId, chatId, result.value.id);
  return { success: true };
}

export async function sendLocationAction(
  workspaceId: string,
  chatId: string,
  input: LocationMessageInput,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const parsed = locationMessageSchema.safeParse(input);
  if (!parsed.success) {
    return { error: 'That location could not be read. Try again.' };
  }
  const limited = await messageRateLimit(user.id);
  if (limited) {
    return { error: limited };
  }
  const { replyToId, ...location } = parsed.data;
  const result = await tryDomainOperation(() =>
    sendLocationMessage(chatId, user.id, location, replyToId),
  );
  if (!result.ok) {
    return result.state;
  }
  publishChat(workspaceId, chatId, result.value.id);
  return { success: true };
}

export async function editMessageAction(
  workspaceId: string,
  chatId: string,
  messageId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const input = parseFormData(editMessageSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const result = await tryDomainOperation(() =>
    editMessage(chatId, messageId, user.id, input.value.body),
  );
  if (!result.ok) {
    return result.state;
  }
  publishChat(workspaceId, chatId);
  return { success: true };
}

export type DeleteScope = 'me' | 'everyone';

export async function deleteMessageAction(
  workspaceId: string,
  chatId: string,
  messageId: string,
  scope: DeleteScope,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const remove = scope === 'everyone' ? deleteMessageForEveryone : deleteMessageForMe;
  const result = await tryDomainOperation(() => remove(chatId, messageId, user.id));
  if (!result.ok) {
    return result.state;
  }
  if (scope === 'everyone') {
    publishChat(workspaceId, chatId);
  } else {
    refreshChat(workspaceId, chatId);
  }
  return { success: true };
}

export async function reactToMessageAction(
  workspaceId: string,
  chatId: string,
  messageId: string,
  emoji: string | null,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const limited = await messageRateLimit(user.id);
  if (limited) {
    return { error: limited };
  }
  const result = await tryDomainOperation(() => reactToMessage(chatId, messageId, user.id, emoji));
  if (!result.ok) {
    return result.state;
  }
  publishChat(workspaceId, chatId);
  return { success: true };
}

export async function toggleStarAction(
  workspaceId: string,
  chatId: string,
  messageId: string,
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const result = await tryDomainOperation(() => toggleStar(chatId, messageId, user.id));
  if (!result.ok) {
    return result.state;
  }
  refreshChat(workspaceId, chatId);
  revalidatePath(chatStarredPath(workspaceId));
  return { success: true };
}

export async function forwardMessageAction(
  workspaceId: string,
  chatId: string,
  messageId: string,
  targetChatIds: string[],
): Promise<FormState> {
  const { user } = await requireChat(workspaceId, chatId);
  const limited = await messageRateLimit(user.id);
  if (limited) {
    return { error: limited };
  }
  const result = await tryDomainOperation(() =>
    forwardMessage(workspaceId, chatId, messageId, user.id, targetChatIds),
  );
  if (!result.ok) {
    return result.state;
  }
  revalidatePath(workspacePath(workspaceId, 'chat'), 'layout');
  const copies = result.value;
  after(async () => {
    for (const copy of copies) {
      await announceChatChange(copy.conversationId);
      await pushNewMessage(copy.id);
    }
  });
  return { success: true };
}

/** Shows the others in the chat that this person is typing; the browser sends it every few seconds. */
export async function typingAction(workspaceId: string, chatId: string, socketId: string) {
  const { user } = await requireChat(workspaceId, chatId);
  await announceTyping(chatId, { id: user.id, name: user.name }, socketId);
}

/** The page of messages just before the given one, for "Load older messages". */
export async function loadOlderMessagesAction(
  workspaceId: string,
  chatId: string,
  before: { id: string; createdAt: string },
): Promise<ThreadPage> {
  const { user } = await requireChat(workspaceId, chatId);
  const cursor = { id: before.id, createdAt: new Date(before.createdAt) };
  const [page, dictionary, locale] = await Promise.all([
    listMessages(chatId, user.id, { before: cursor }),
    getDictionary(),
    getLocale(),
  ]);
  const messages = await toThread(page.messages, {
    workspaceId,
    chatId,
    viewerId: user.id,
    locale,
    text: dictionary.chat,
  });
  return { messages, hasOlder: page.hasOlder };
}

export async function startDirectChatAction(
  workspaceId: string,
  otherUserId: string,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);

  const result = await tryDomainOperation(() => startDirectChat(workspaceId, user.id, otherUserId));
  if (!result.ok) {
    return result.state;
  }
  redirect(chatPath(workspaceId, result.value.id));
}
