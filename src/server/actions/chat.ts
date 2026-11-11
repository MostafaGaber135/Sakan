'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { notFound, redirect } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { checkRateLimits } from '@/server/rate-limit';
import { rateLimitCheck } from '@/lib/rate-limits';
import { chatGroupSchema, chatMessageSchema } from '@/lib/validators/chat';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { chatPath, workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import {
  createGroup,
  findChatForMember,
  leaveGroup,
  sendMessage,
  startDirectChat,
} from '@/server/services/chat';

export async function sendMessageAction(
  workspaceId: string,
  chatId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);
  if (!(await findChatForMember(workspaceId, chatId, user.id))) {
    notFound();
  }

  const input = parseFormData(chatMessageSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const limited = await checkRateLimits([rateLimitCheck('chatMessage', user.id)]);
  if (limited) {
    return { error: limited };
  }

  await sendMessage(chatId, user.id, input.value.body);
  revalidatePath(chatPath(workspaceId, chatId));
  return { success: true };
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

function groupInputOf(formData: FormData) {
  return chatGroupSchema.safeParse({
    title: formData.get('title') ?? '',
    memberIds: formData.getAll('memberIds').map(String),
  });
}

export async function createGroupAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);

  const input = groupInputOf(formData);
  if (!input.success) {
    return { fieldErrors: z.flattenError(input.error).fieldErrors };
  }
  const limited = await checkRateLimits([rateLimitCheck('chatGroup', user.id)]);
  if (limited) {
    return { error: limited };
  }

  const result = await tryDomainOperation(() => createGroup(workspaceId, user.id, input.data));
  if (!result.ok) {
    return result.state;
  }
  redirect(chatPath(workspaceId, result.value.id));
}

export async function leaveGroupAction(workspaceId: string, chatId: string): Promise<FormState> {
  const { user } = await requireMember(workspaceId);

  const result = await tryDomainOperation(() => leaveGroup(workspaceId, chatId, user.id));
  if (!result.ok) {
    return result.state;
  }
  revalidatePath(workspacePath(workspaceId, 'chat'));
  redirect(workspacePath(workspaceId, 'chat'));
}
