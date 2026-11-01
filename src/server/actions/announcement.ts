'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { announcementSchema } from '@/lib/validators/announcement';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  createAnnouncement,
  deleteAnnouncement,
  setPinned,
  updateAnnouncement,
} from '@/server/services/announcement';

function refresh(workspaceId: string) {
  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
}

export async function createAnnouncementAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'announcements:manage');

  const input = parseFormData(announcementSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  await createAnnouncement(workspaceId, membership.userId, input.value);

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

  refresh(workspaceId);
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

  refresh(workspaceId);
  return { success: true };
}

export async function setPinnedAction(
  workspaceId: string,
  announcementId: string,
  pinned: boolean,
): Promise<FormState> {
  await requirePermission(workspaceId, 'announcements:manage');

  const result = await tryDomainOperation(() => setPinned(workspaceId, announcementId, pinned));
  if (!result.ok) {
    return result.state;
  }

  refresh(workspaceId);
  return { success: true };
}
