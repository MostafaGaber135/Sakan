'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { checkRateLimits } from '@/server/rate-limit';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  assignSchema,
  commentSchema,
  maintenanceRequestSchema,
  statusChangeSchema,
} from '@/lib/validators/maintenance';
import {
  addComment,
  assignRequest,
  changeStatus,
  createRequest,
  type MaintenanceActor,
} from '@/server/services/maintenance';
import { attachReceipt, attachToRequest } from '@/server/services/attachment';

async function getActor(workspaceId: string): Promise<MaintenanceActor> {
  const { membership } = await requireMember(workspaceId);
  return { userId: membership.userId, role: membership.role };
}

export async function createRequestAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const input = parseFormData(maintenanceRequestSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() => createRequest(workspaceId, actor, input.value));
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId, 'maintenance'), 'layout');
  redirect(maintenanceRequestPath(workspaceId, result.value.id));
}

export async function assignAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const input = parseFormData(assignSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { assigneeId } = input.value;

  const result = await tryDomainOperation(() =>
    assignRequest(workspaceId, actor, requestId, assigneeId),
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

  revalidatePath(workspacePath(workspaceId, 'maintenance'), 'layout');
  return { success: true, message: 'Assigned.' };
}

export async function changeStatusAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const input = parseFormData(statusChangeSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { status, note } = input.value;

  const result = await tryDomainOperation(() =>
    changeStatus(workspaceId, actor, requestId, status, note),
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

  revalidatePath(workspacePath(workspaceId, 'maintenance'), 'layout');
  return { success: true, message: 'Status updated.' };
}

export async function commentAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const input = parseFormData(commentSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() =>
    addComment(workspaceId, actor, requestId, input.value.body),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId, 'maintenance'), 'layout');
  return { success: true };
}

async function uploadLimit(userId: string) {
  return checkRateLimits([{ key: `upload:user:${userId}`, rule: RATE_LIMITS.upload }]);
}

async function readImage(formData: FormData) {
  const file = formData.get('photo');
  if (!(file instanceof File)) {
    return null;
  }
  return new Uint8Array(await file.arrayBuffer());
}

export async function uploadRequestPhotoAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const limited = await uploadLimit(actor.userId);
  if (limited) {
    return { error: limited };
  }

  const bytes = await readImage(formData);
  if (!bytes) {
    return { error: 'Choose an image to upload.' };
  }

  const result = await tryDomainOperation(() =>
    attachToRequest(workspaceId, actor, requestId, bytes),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId, 'maintenance'), 'layout');
  return { success: true, message: 'Photo added.' };
}

export async function uploadReceiptAction(
  workspaceId: string,
  ledgerEntryId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const limited = await uploadLimit(actor.userId);
  if (limited) {
    return { error: limited };
  }

  const bytes = await readImage(formData);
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
