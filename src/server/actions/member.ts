'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { MemberError, removeMember, updateMemberRole } from '@/server/services/member';
import { removeMemberSchema, updateMemberRoleSchema } from '@/lib/validators/member';

export type MemberActionState = {
  error?: string;
  success?: boolean;
};

export async function updateMemberRoleAction(
  workspaceId: string,
  _prevState: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const { user } = await requirePermission(workspaceId, 'members:update-role');

  const parsed = updateMemberRoleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: 'Invalid request.' };
  }

  try {
    await updateMemberRole(workspaceId, parsed.data.memberId, parsed.data.role);
  } catch (error) {
    if (error instanceof MemberError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.role_changed',
    targetId: parsed.data.memberId,
    details: { role: parsed.data.role },
  });

  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
  return { success: true };
}

export async function removeMemberAction(
  workspaceId: string,
  _prevState: MemberActionState,
  formData: FormData,
): Promise<MemberActionState> {
  const { user } = await requirePermission(workspaceId, 'members:remove');

  const parsed = removeMemberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: 'Invalid request.' };
  }

  let removedUserId: string;
  try {
    const removed = await removeMember(workspaceId, parsed.data.memberId);
    removedUserId = removed.userId;
  } catch (error) {
    if (error instanceof MemberError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.removed',
    targetId: parsed.data.memberId,
    details: { userId: removedUserId },
  });

  if (removedUserId === user.id) {
    redirect('/');
  }

  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
  return { success: true };
}