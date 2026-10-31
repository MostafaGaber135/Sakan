'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { BuildingError, createBuilding } from '@/server/services/building';
import { createBuildingSchema } from '@/lib/validators/building';

export type BuildingFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: boolean;
};

export async function createBuildingAction(
  workspaceId: string,
  _prevState: BuildingFormState,
  formData: FormData,
): Promise<BuildingFormState> {
  await requirePermission(workspaceId, 'buildings:manage');

  const parsed = createBuildingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await createBuilding(workspaceId, parsed.data);
  } catch (error) {
    if (error instanceof BuildingError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
  return { success: true };
}