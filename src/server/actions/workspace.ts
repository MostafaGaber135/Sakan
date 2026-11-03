'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/server/auth/session';
import { createWorkspace } from '@/server/services/workspace';
import { createWorkspaceSchema } from '@/lib/validators/workspace';
import { HOME_PATH } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';

export type WorkspaceFormState = FormState<{ name?: string; address?: string }>;

export async function createWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const user = await requireUser();

  const input = parseFormData(createWorkspaceSchema, formData);
  const values = {
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
  };

  if (!input.ok) {
    return { ...input.state, values };
  }

  await createWorkspace(user.id, input.value);
  revalidatePath(HOME_PATH);

  return { success: true };
}
