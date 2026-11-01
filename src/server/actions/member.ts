'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { removeMember, updateMemberRole } from '@/server/services/member';
import { removeMemberSchema, updateMemberRoleSchema } from '@/lib/validators/member';
import { HOME_PATH, workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { tryDomainOperation } from '@/lib/action-result';

const INVALID_REQUEST: FormState = { error: 'Invalid request.' };

export async function updateMemberRoleAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requirePermission(workspaceId, 'members:update-role');

  const parsed = updateMemberRoleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return INVALID_REQUEST;
  }
  const { memberId, role } = parsed.data;

  const result = await tryDomainOperation(() => updateMemberRole(workspaceId, memberId, role));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.role_changed',
    targetId: memberId,
    details: { role },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}

export async function removeMemberAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user } = await requirePermission(workspaceId, 'members:remove');

  const parsed = removeMemberSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return INVALID_REQUEST;
  }
  const { memberId } = parsed.data;

  const result = await tryDomainOperation(() => removeMember(workspaceId, memberId));
  if (!result.ok) {
    return result.state;
  }
  const removedUserId = result.value.userId;

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.removed',
    targetId: memberId,
    details: { userId: removedUserId },
  });

  if (removedUserId === user.id) {
    redirect(HOME_PATH);
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}
