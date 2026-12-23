'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireMember } from '@/server/auth/permissions';
import { rejectDemoSession, requireUser } from '@/server/auth/session';
import { archiveChat, muteChat, pinChat } from '@/server/services/chat-preferences';
import { deletePushSubscription, savePushSubscription } from '@/server/services/push-subscriptions';
import { tryDomainOperation } from '@/lib/action-result';
import { isMuteOption, type MuteOption } from '@/lib/chat-preferences';
import { isAllowedPushEndpoint } from '@/lib/push-endpoints';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';

async function changeSetting(
  workspaceId: string,
  change: (userId: string) => Promise<void>,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);
  const result = await tryDomainOperation(() => change(user.id));
  if (!result.ok) {
    return result.state;
  }
  revalidatePath(workspacePath(workspaceId, 'chat'), 'layout');
  return { success: true };
}

export async function muteChatAction(
  workspaceId: string,
  chatId: string,
  option: MuteOption | null,
): Promise<FormState> {
  // Signed in first, so a demo visitor is refused even with an option that is not on the list.
  await rejectDemoSession();
  if (option !== null && !isMuteOption(option)) {
    return { error: 'Chat not found.' };
  }
  return changeSetting(workspaceId, (userId) => muteChat(workspaceId, chatId, userId, option));
}

export async function pinChatAction(
  workspaceId: string,
  chatId: string,
  pinned: boolean,
): Promise<FormState> {
  return changeSetting(workspaceId, (userId) => pinChat(workspaceId, chatId, userId, pinned));
}

export async function archiveChatAction(
  workspaceId: string,
  chatId: string,
  archived: boolean,
): Promise<FormState> {
  return changeSetting(workspaceId, (userId) => archiveChat(workspaceId, chatId, userId, archived));
}

const subscriptionSchema = z.object({
  endpoint: z.url().max(2000).refine(isAllowedPushEndpoint),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function savePushSubscriptionAction(subscription: unknown): Promise<FormState> {
  const user = await requireUser();
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) {
    return { error: 'This browser cannot show notifications.' };
  }
  await savePushSubscription(user.id, parsed.data);
  return { success: true };
}

export async function removePushSubscriptionAction(endpoint: string): Promise<FormState> {
  const user = await requireUser();
  await deletePushSubscription(user.id, endpoint);
  return { success: true };
}
