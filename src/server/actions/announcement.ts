'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { announcementSchema } from '@/lib/validators/announcement';
import type { FormState } from '@/lib/form-state';
import {
  AnnouncementError,
  createAnnouncement,
  deleteAnnouncement,
  setPinned,
  updateAnnouncement,
} from '@/server/services/announcement';

function refresh(workspaceId: string) {
  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
}

function toFormState(error: unknown): FormState {
  if (error instanceof AnnouncementError) {
    return { error: error.message };
  }
  throw error;
}

export async function createAnnouncementAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'announcements:manage');

  const parsed = announcementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await createAnnouncement(workspaceId, membership.userId, parsed.data);

  refresh(workspaceId);
  return { success: true, message: 'Announcement posted.' };
}

export async function updateAnnouncementAction(
  workspaceId: string,
  announcementId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await requirePermission(workspaceId, 'announcements:manage');

  const parsed = announcementSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await updateAnnouncement(workspaceId, announcementId, parsed.data);
  } catch (error) {
    return toFormState(error);
  }

  refresh(workspaceId);
  return { success: true, message: 'Saved.' };
}

export async function deleteAnnouncementAction(
  workspaceId: string,
  announcementId: string,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'announcements:manage');

  try {
    await deleteAnnouncement(workspaceId, announcementId);
  } catch (error) {
    return toFormState(error);
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'announcement.deleted',
    targetId: announcementId,
  });

  refresh(workspaceId);
  return { success: true };
}

export async function setPinnedAction(
  workspaceId: string,
  announcementId: string,
  pinned: boolean,
): Promise<FormState> {
  await requirePermission(workspaceId, 'announcements:manage');

  try {
    await setPinned(workspaceId, announcementId, pinned);
  } catch (error) {
    return toFormState(error);
  }

  refresh(workspaceId);
  return { success: true };
}