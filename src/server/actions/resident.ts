'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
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
  await requirePermission(workspaceId, 'residents:manage');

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

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}

export async function setRepresentativeAction(
  workspaceId: string,
  residencyId: string,
): Promise<ResidentFormState> {
  await requirePermission(workspaceId, 'residents:manage');

  try {
    await setRepresentative(workspaceId, residencyId);
  } catch (error) {
    if (error instanceof ResidentError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}

export async function endResidencyAction(
  workspaceId: string,
  residencyId: string,
): Promise<ResidentFormState> {
  await requirePermission(workspaceId, 'residents:manage');

  try {
    await endResidency(workspaceId, residencyId);
  } catch (error) {
    if (error instanceof ResidentError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}