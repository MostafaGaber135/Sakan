'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/server/auth/session';
import { requirePermission } from '@/server/auth/permissions';
import {
  acceptInvitation,
  createInvitation,
  InvitationError,
} from '@/server/services/invitation';
import { createInvitationSchema } from '@/lib/validators/invitation';

export type InvitationFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: boolean;
};

export async function createInvitationAction(
  workspaceId: string,
  _prevState: InvitationFormState,
  formData: FormData,
): Promise<InvitationFormState> {
  const { user } = await requirePermission(workspaceId, 'members:invite');

  const parsed = createInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await createInvitation(workspaceId, user.id, parsed.data);
  } catch (error) {
    if (error instanceof InvitationError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(`/workspaces/${workspaceId}`);
  return { success: true };
}

export async function acceptInvitationAction(token: string): Promise<InvitationFormState> {
  const user = await requireUser();

  let workspaceId: string;
  try {
    workspaceId = await acceptInvitation(token, user);
  } catch (error) {
    if (error instanceof InvitationError) {
      return { error: error.message };
    }
    throw error;
  }

  redirect(`/workspaces/${workspaceId}`);
}