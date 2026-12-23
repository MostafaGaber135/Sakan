'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { announceChatChange } from '@/server/realtime';
import { redirect } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { rejectDemoSession } from '@/server/auth/session';
import { checkRateLimits } from '@/server/rate-limit';
import { rateLimitCheck } from '@/lib/rate-limits';
import { readUploadedBytes } from '@/lib/uploads';
import { chatGroupSchema, groupInfoSchema, groupMembersSchema } from '@/lib/validators/chat';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { chatPath, workspacePath } from '@/lib/paths';
import { GROUP_PHOTO_FIELD } from '@/lib/chat';
import type { FormState } from '@/lib/form-state';
import {
  addGroupMembers,
  createGroup,
  leaveGroup,
  removeGroupMember,
  removeGroupPhoto,
  setGroupAdmin,
  updateGroupInfo,
  updateGroupPhoto,
} from '@/server/services/chat-groups';

function refreshChats(workspaceId: string) {
  revalidatePath(workspacePath(workspaceId, 'chat'), 'layout');
}

/** Also tells the members removed by the change, so their pages update too. */
async function changeGroup(
  workspaceId: string,
  chatId: string,
  change: (userId: string) => Promise<unknown>,
  removed: string[] = [],
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);
  const result = await tryDomainOperation(() => change(user.id));
  if (!result.ok) {
    return result.state;
  }
  refreshChats(workspaceId);
  after(() => announceChatChange(chatId, { alsoNotify: [user.id, ...removed] }));
  return { success: true };
}

function memberIdsOf(formData: FormData) {
  return formData.getAll('memberIds').map(String);
}

export async function createGroupAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);
  const input = chatGroupSchema.safeParse({
    title: formData.get('title') ?? '',
    memberIds: memberIdsOf(formData),
  });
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
  const groupId = result.value.id;
  after(() => announceChatChange(groupId));
  redirect(chatPath(workspaceId, groupId));
}

export async function addGroupMembersAction(
  workspaceId: string,
  chatId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  // Signed in first, so a demo visitor is refused even with input that fails to parse.
  await rejectDemoSession();
  const input = groupMembersSchema.safeParse({ memberIds: memberIdsOf(formData) });
  if (!input.success) {
    return { fieldErrors: z.flattenError(input.error).fieldErrors };
  }
  return changeGroup(workspaceId, chatId, (userId) =>
    addGroupMembers(workspaceId, chatId, userId, input.data.memberIds),
  );
}

export async function removeGroupMemberAction(
  workspaceId: string,
  chatId: string,
  memberId: string,
): Promise<FormState> {
  return changeGroup(
    workspaceId,
    chatId,
    (userId) => removeGroupMember(workspaceId, chatId, userId, memberId),
    [memberId],
  );
}

export async function setGroupAdminAction(
  workspaceId: string,
  chatId: string,
  memberId: string,
  admin: boolean,
): Promise<FormState> {
  return changeGroup(workspaceId, chatId, (userId) =>
    setGroupAdmin(workspaceId, chatId, userId, memberId, admin),
  );
}

export async function updateGroupInfoAction(
  workspaceId: string,
  chatId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await rejectDemoSession();
  const input = parseFormData(groupInfoSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const state = await changeGroup(workspaceId, chatId, (userId) =>
    updateGroupInfo(workspaceId, chatId, userId, input.value),
  );
  return state.success ? { success: true, message: 'Saved.' } : state;
}

export async function uploadGroupPhotoAction(
  workspaceId: string,
  chatId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requireMember(workspaceId);
  const limited = await checkRateLimits([rateLimitCheck('upload', user.id)]);
  if (limited) {
    return { error: limited };
  }
  const bytes = (await readUploadedBytes(formData, GROUP_PHOTO_FIELD)) ?? new Uint8Array();
  return changeGroup(workspaceId, chatId, (userId) =>
    updateGroupPhoto(workspaceId, chatId, userId, bytes),
  );
}

export async function removeGroupPhotoAction(
  workspaceId: string,
  chatId: string,
): Promise<FormState> {
  return changeGroup(workspaceId, chatId, (userId) =>
    removeGroupPhoto(workspaceId, chatId, userId),
  );
}

export async function leaveGroupAction(workspaceId: string, chatId: string): Promise<FormState> {
  const state = await changeGroup(workspaceId, chatId, (userId) =>
    leaveGroup(workspaceId, chatId, userId),
  );
  if (!state.success) {
    return state;
  }
  redirect(workspacePath(workspaceId, 'chat'));
}
