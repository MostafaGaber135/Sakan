'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { createBuilding } from '@/server/services/building';
import { recordAudit } from '@/server/services/audit';
import { createBuildingSchema } from '@/lib/validators/building';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';

export async function createBuildingAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'buildings:manage');

  const input = parseFormData(createBuildingSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() => createBuilding(workspaceId, input.value));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'building.created',
    targetId: result.value.id,
    details: { name: result.value.name },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}
