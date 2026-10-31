'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireMember } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import type { FormState } from '@/lib/form-state';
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
  MaintenanceError,
  type MaintenanceActor,
} from '@/server/services/maintenance';
import { AttachmentError, attachReceipt, attachToRequest } from '@/server/services/attachment';
async function getActor(workspaceId: string): Promise<MaintenanceActor> {
  const { membership } = await requireMember(workspaceId);
  return { userId: membership.userId, role: membership.role };
}

function maintenancePath(workspaceId: string) {
  return `/workspaces/${workspaceId}/maintenance`;
}

export async function createRequestAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const parsed = maintenanceRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  let requestId: string;
  try {
    const request = await createRequest(workspaceId, actor, parsed.data);
    requestId = request.id;
  } catch (error) {
    if (error instanceof MaintenanceError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(maintenancePath(workspaceId), 'layout');
  redirect(`${maintenancePath(workspaceId)}/${requestId}`);
}

export async function assignAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const parsed = assignSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await assignRequest(workspaceId, actor, requestId, parsed.data.assigneeId);
  } catch (error) {
    if (error instanceof MaintenanceError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'maintenance.assigned',
    targetId: requestId,
    details: { assigneeId: parsed.data.assigneeId },
  });

  revalidatePath(maintenancePath(workspaceId), 'layout');
  return { success: true, message: 'Assigned.' };
}

export async function changeStatusAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const parsed = statusChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await changeStatus(workspaceId, actor, requestId, parsed.data.status, parsed.data.note);
  } catch (error) {
    if (error instanceof MaintenanceError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'maintenance.status_changed',
    targetId: requestId,
    details: { status: parsed.data.status },
  });

  revalidatePath(maintenancePath(workspaceId), 'layout');
  return { success: true, message: 'Status updated.' };
}

export async function commentAction(
  workspaceId: string,
  requestId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const actor = await getActor(workspaceId);

  const parsed = commentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await addComment(workspaceId, actor, requestId, parsed.data.body);
  } catch (error) {
    if (error instanceof MaintenanceError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(maintenancePath(workspaceId), 'layout');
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

  try {
    await attachToRequest(workspaceId, actor, requestId, bytes);
  } catch (error) {
    if (error instanceof AttachmentError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(maintenancePath(workspaceId), 'layout');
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

  try {
    await attachReceipt(workspaceId, actor, ledgerEntryId, bytes);
  } catch (error) {
    if (error instanceof AttachmentError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: actor.userId,
    action: 'payment.receipt_attached',
    targetId: ledgerEntryId,
  });

  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
  return { success: true, message: 'Receipt added.' };
}