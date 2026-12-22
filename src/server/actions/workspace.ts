'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/session';
import { createFirstWorkspace, createWorkspace } from '@/server/services/workspace';
import { createWorkspaceSchema, firstWorkspaceSchema } from '@/lib/validators/workspace';
import { HOME_PATH, workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';
import { getDictionary } from '@/server/i18n';

export type WorkspaceFormState = FormState<{
  name?: string;
  address?: string;
  latitude?: string;
  longitude?: string;
}>;

export async function createWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const user = await requireUser();

  const input = parseFormData(createWorkspaceSchema, formData);
  const values = {
    name: String(formData.get('name') ?? ''),
    address: String(formData.get('address') ?? ''),
    latitude: String(formData.get('latitude') ?? ''),
    longitude: String(formData.get('longitude') ?? ''),
  };

  if (!input.ok) {
    return { ...input.state, values };
  }

  const dictionary = await getDictionary();
  const workspace = await createWorkspace(user.id, input.value, dictionary.units.mainBuilding);
  revalidatePath(HOME_PATH, 'layout');
  redirect(workspacePath(workspace.id, 'units'));
}

export async function createFirstWorkspaceAction(
  _prevState: WorkspaceFormState,
  formData: FormData,
): Promise<WorkspaceFormState> {
  const user = await requireUser();
  const input = parseFormData(firstWorkspaceSchema, formData);
  const values = { name: String(formData.get('name') ?? '') };
  if (!input.ok) {
    return { ...input.state, values };
  }

  const dictionary = await getDictionary();
  const { workspaceId } = await createFirstWorkspace(
    user.id,
    input.value.name,
    dictionary.units.mainBuilding,
  );
  revalidatePath(HOME_PATH, 'layout');
  redirect(workspacePath(workspaceId, 'units'));
}
