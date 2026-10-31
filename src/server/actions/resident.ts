'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { addResidentSchema } from '@/lib/validators/resident';
import {
  addResident,
  endResidency,
  ResidentError,
  setRepresentative,
} from '@/server/services/resident';

export type ResidentFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: boolean;
};

export async function addResidentAction(
  workspaceId: string,
  _prevState: ResidentFormState,
  formData: FormData,
): Promise<ResidentFormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  const parsed = addResidentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await addResident(workspaceId, parsed.data);
  } catch (error) {
    if (error instanceof ResidentError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.added',
    targetId: parsed.data.unitId,
    details: {
      unitId: parsed.data.unitId,
      userId: parsed.data.userId,
      type: parsed.data.type,
      isRepresentative: parsed.data.isRepresentative,
    },
  });

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}

export async function setRepresentativeAction(
  workspaceId: string,
  residencyId: string,
): Promise<ResidentFormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  try {
    await setRepresentative(workspaceId, residencyId);
  } catch (error) {
    if (error instanceof ResidentError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.representative_set',
    targetId: residencyId,
  });

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}

export async function endResidencyAction(
  workspaceId: string,
  residencyId: string,
): Promise<ResidentFormState> {
  const { membership } = await requirePermission(workspaceId, 'residents:manage');

  try {
    await endResidency(workspaceId, residencyId);
  } catch (error) {
    if (error instanceof ResidentError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'resident.ended',
    targetId: residencyId,
  });

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}