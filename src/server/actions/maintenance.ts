'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { requireMember } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { rateLimitCheck } from '@/lib/rate-limits';
import { maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { checkRateLimits } from '@/server/rate-limit';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { readUploadedBytes } from '@/lib/uploads';
import {
  assignSchema,
  commentSchema,
  maintenanceRequestSchema,
  statusChangeSchema,
} from '@/lib/validators/maintenance';
import {
  createMaintenanceComment,
  assignMaintenanceRequest,
  updateMaintenanceStatus,
  createMaintenanceRequest,
  toggleCommentReaction,
  type MaintenanceActor,
} from '@/server/services/maintenance';
import { attachReceipt, attachToRequest } from '@/server/services/attachment';
import { readOptionalImage } from '@/server/image-upload';
import { NOTICE_PARAM, PHOTO_FAILED_NOTICE } from '@/lib/maintenance';
import type { MaintenanceEvent } from '@/lib/notifications';
import { notifyMaintenance } from '@/server/services/notification';

const PHOTO_FIELD = 'photo';

function notifyAfterResponse(
  workspaceId: string,
  requestId: string,
  actor: MaintenanceActor,
  event: MaintenanceEvent,
) {
  after(() => notifyMaintenance({ workspaceId, requestId, actorId: actor.userId, event }));
}

async function getMaintenanceActor(workspaceId: string): Promise<MaintenanceActor> {
  const { membership } = await requireMember(workspaceId);
  return { userId: membership.userId, role: membership.role };
}

export async function createRequestAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const input = parseFormData(maintenanceRequestSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkUserRateLimit('maintenanceRequest', actor.userId);
  if (limited) {
    return { error: limited };
  }

  const photo = await readOptionalImage(formData, PHOTO_FIELD, actor.userId);
  if (!photo.ok) {
    return photo.state;
  }

  const result = await tryDomainOperation(() =>
    createMaintenanceRequest(workspaceId, actor, input.value),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'maintenance.created',
    targetId: result.value.id,
    details: { priority: input.value.priority },
  });
  notifyAfterResponse(workspaceId, result.value.id, actor, { type: 'MAINTENANCE_REPORTED' });

  revalidatePath(workspacePath(workspaceId), 'layout');
  const requestPath = maintenanceRequestPath(workspaceId, result.value.id);
  const photoSaved =
    !photo.bytes || (await attachFirstPhoto(workspaceId, actor, result.value.id, photo.bytes));
  redirect(photoSaved ? requestPath : `${requestPath}?${NOTICE_PARAM}=${PHOTO_FAILED_NOTICE}`);
}

async function attachFirstPhoto(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
  bytes: Uint8Array,
) {
  try {
    await attachToRequest(workspaceId, actor, requestId, bytes);
    return true;
  } catch (error) {
    console.error('Could not store a maintenance photo', error);
    return false;
  }
}

export async function assignAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const input = parseFormData(assignSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { assigneeId } = input.value;

  const result = await tryDomainOperation(() =>
    assignMaintenanceRequest(workspaceId, actor, requestId, assigneeId),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'maintenance.assigned',
    targetId: requestId,
    details: { assigneeId },
  });
  notifyAfterResponse(workspaceId, requestId, actor, { type: 'MAINTENANCE_ASSIGNED' });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Assigned.' };
}

export async function changeStatusAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const input = parseFormData(statusChangeSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { status, note } = input.value;

  const result = await tryDomainOperation(() =>
    updateMaintenanceStatus(workspaceId, actor, requestId, status, note),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'maintenance.status_changed',
    targetId: requestId,
    details: { status },
  });
  notifyAfterResponse(workspaceId, requestId, actor, { type: 'MAINTENANCE_STATUS', status });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Status updated.' };
}

export async function commentAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const input = parseFormData(commentSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkUserRateLimit('maintenanceComment', actor.userId);
  if (limited) {
    return { error: limited };
  }

  const result = await tryDomainOperation(() =>
    createMaintenanceComment(workspaceId, actor, requestId, input.value.body),
  );
  if (!result.ok) {
    return result.state;
  }
  notifyAfterResponse(workspaceId, requestId, actor, { type: 'MAINTENANCE_COMMENT' });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true };
}

export async function toggleReactionAction(
  workspaceId: string,
  requestId: string,
  commentId: string,
  emoji: string,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const result = await tryDomainOperation(() =>
    toggleCommentReaction(workspaceId, actor, commentId, emoji),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(maintenanceRequestPath(workspaceId, requestId));
  return { success: true };
}

type UserRateLimit = 'upload' | 'maintenanceRequest' | 'maintenanceComment';

async function checkUserRateLimit(name: UserRateLimit, userId: string) {
  return checkRateLimits([rateLimitCheck(name, userId)]);
}

export async function uploadRequestPhotoAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const limited = await checkUserRateLimit('upload', actor.userId);
  if (limited) {
    return { error: limited };
  }

  const bytes = await readUploadedBytes(formData, PHOTO_FIELD);
  if (!bytes) {
    return { error: 'Choose an image to upload.' };
  }

  const result = await tryDomainOperation(() =>
    attachToRequest(workspaceId, actor, requestId, bytes),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Photo added.' };
}

export async function uploadReceiptAction(
  workspaceId: string,
  ledgerEntryId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getMaintenanceActor(workspaceId);

  const limited = await checkUserRateLimit('upload', actor.userId);
  if (limited) {
    return { error: limited };
  }

  const bytes = await readUploadedBytes(formData, PHOTO_FIELD);
  if (!bytes) {
    return { error: 'Choose an image to upload.' };
  }

  const result = await tryDomainOperation(() =>
    attachReceipt(workspaceId, actor, ledgerEntryId, bytes),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'payment.receipt_attached',
    targetId: ledgerEntryId,
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Receipt added.' };
}
