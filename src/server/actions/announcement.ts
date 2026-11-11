'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { announcementSchema, newAnnouncementSchema } from '@/lib/validators/announcement';
import { emailAnnouncement } from '@/server/announcement-emails';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  createAnnouncement,
  deleteAnnouncement,
  updateAnnouncementPin,
  updateAnnouncement,
} from '@/server/services/announcement';

export async function createAnnouncementAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user, workspace } = await requirePermission(workspaceId, 'announcements:manage');

  const input = parseFormData(newAnnouncementSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() =>
    createAnnouncement(workspaceId, user.id, input.value),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'announcement.posted',
    targetId: result.value.id,
    details: { title: input.value.title },
  });

  after(() => emailAnnouncement(workspace, user, input.value));
  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Announcement posted.' };
}

export async function updateAnnouncementAction(
  workspaceId: string,
  announcementId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'announcements:manage');

  const input = parseFormData(announcementSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() =>
    updateAnnouncement(workspaceId, announcementId, input.value),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'announcement.updated',
    targetId: announcementId,
    details: { title: input.value.title },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Saved.' };
}

export async function deleteAnnouncementAction(
  workspaceId: string,
  announcementId: string,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'announcements:manage');

  const result = await tryDomainOperation(() => deleteAnnouncement(workspaceId, announcementId));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'announcement.deleted',
    targetId: announcementId,
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}

export async function setPinnedAction(
  workspaceId: string,
  announcementId: string,
  pinned: boolean,
): Promise<FormState> {
  await requirePermission(workspaceId, 'announcements:manage');

  const result = await tryDomainOperation(() =>
    updateAnnouncementPin(workspaceId, announcementId, pinned),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}
