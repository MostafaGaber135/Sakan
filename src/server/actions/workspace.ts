'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/server/auth/session';
import { createWorkspace } from '@/server/services/workspace';
import { createWorkspaceSchema } from '@/lib/validators/workspace';

export type WorkspaceFormState = {
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { name?: string; address?: string };
  success?: boolean;
};

export async function createWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const user = await requireUser();

  const parsed = createWorkspaceSchema.safeParse(Object.fromEntries(formData));
  const values = {
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
  };

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  await createWorkspace(user.id, parsed.data);
  revalidatePath('/');

  return { success: true };
}