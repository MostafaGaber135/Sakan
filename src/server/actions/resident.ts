'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { addResidentSchema, moveInSchema } from '@/lib/validators/resident';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  createResidency,
  endResidency,
  updateMoveInDate,
  updateUnitRepresentative,
} from '@/server/services/resident';

export async function addResidentAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  const input = parseFormData(addResidentSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const resident = input.value;

  const result = await tryDomainOperation(() => createResidency(workspaceId, resident));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.added',
    targetId: resident.unitId,
    details: {
      unitId: resident.unitId,
      userId: resident.userId,
      type: resident.type,
      isRepresentative: resident.isRepresentative,
    },
  });

  revalidatePath(workspacePath(workspaceId, 'units'));
  return { success: true };
}

export async function setRepresentativeAction(
  workspaceId: string,
  residencyId: string,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  const result = await tryDomainOperation(() => updateUnitRepresentative(workspaceId, residencyId));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.representative_set',
    targetId: residencyId,
  });

  revalidatePath(workspacePath(workspaceId, 'units'));
  return { success: true };
}

export async function endResidencyAction(
  workspaceId: string,
  residencyId: string,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  const result = await tryDomainOperation(() => endResidency(workspaceId, residencyId));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.ended',
    targetId: residencyId,
  });

  revalidatePath(workspacePath(workspaceId, 'units'));
  return { success: true };
}

export async function updateMoveInDateAction(
  workspaceId: string,
  residencyId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  const input = parseFormData(moveInSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() =>
    updateMoveInDate(workspaceId, residencyId, input.value.movedIn),
  );
  if (!result.ok) {
    return result.state;
  }

  const { unitId, from, to } = result.value;
  if (from !== to) {
    await recordAudit({
      workspaceId,
      actorId: membership.userId,
      action: 'resident.move_in_changed',
      targetId: residencyId,
      details: { unitId, from, to },
    });
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Move-in date saved.' };
}
