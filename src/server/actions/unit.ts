'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { unitSchema } from '@/lib/validators/unit';
import { createUnit, updateUnit, UnitError } from '@/server/services/unit';

export type UnitFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: boolean;
};

export async function createUnitAction(
  workspaceId: string,
  _prevState: UnitFormState,
  formData: FormData,
): Promise<UnitFormState> {
  await requirePermission(workspaceId, 'units:manage');

  const parsed = unitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await createUnit(workspaceId, parsed.data);
  } catch (error) {
    if (error instanceof UnitError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}

export async function updateUnitAction(
  workspaceId: string,
  unitId: string,
  _prevState: UnitFormState,
  formData: FormData,
): Promise<UnitFormState> {
  await requirePermission(workspaceId, 'units:manage');

  const parsed = unitSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await updateUnit(workspaceId, unitId, parsed.data);
  } catch (error) {
    if (error instanceof UnitError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}/units`);
  return { success: true };
}