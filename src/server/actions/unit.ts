'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { unitSchema } from '@/lib/validators/unit';
import { workspacePath } from '@/lib/paths';
import { createUnit, updateUnit } from '@/server/services/unit';
import { recordAudit } from '@/server/services/audit';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';

export async function createUnitAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'units:manage');

  const input = parseFormData(unitSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() => createUnit(workspaceId, input.value));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'unit.created',
    targetId: result.value.id,
    details: { unitId: result.value.id },
  });

  revalidatePath(workspacePath(workspaceId, 'units'));
  return { success: true };
}

export async function updateUnitAction(
  workspaceId: string,
  unitId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'units:manage');

  const input = parseFormData(unitSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() => updateUnit(workspaceId, unitId, input.value));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'unit.updated',
    targetId: unitId,
    details: { unitId },
  });

  revalidatePath(workspacePath(workspaceId, 'units'));
  return { success: true };
}
