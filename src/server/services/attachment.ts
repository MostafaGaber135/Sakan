import 'server-only';
import { randomUUID } from 'node:crypto';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { can } from '@/lib/permissions';
import { detectImageType, IMAGE_EXTENSIONS, MAX_IMAGE_BYTES } from '@/lib/files';
import { isFinalStatus } from '@/lib/maintenance';
import { storeFile } from '@/server/storage';
import { getRequest, type MaintenanceActor } from '@/server/services/maintenance';
import { isActiveResident } from '@/server/services/resident';

export class AttachmentError extends DomainError {}

type AttachmentLink = { maintenanceRequestId: string } | { ledgerEntryId: string };

function validateImage(bytes: Uint8Array) {
  if (bytes.byteLength === 0) {
    throw new AttachmentError('Choose an image to upload.');
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new AttachmentError('The image must be 4 MB or smaller.');
  }

  const contentType = detectImageType(bytes);
  if (!contentType) {
    throw new AttachmentError('Only JPEG, PNG and WebP images are allowed.');
  }
  return contentType;
}

async function saveAttachment(
  workspaceId: string,
  uploadedById: string,
  bytes: Uint8Array,
  link: AttachmentLink,
) {
  const contentType = validateImage(bytes);
  const pathname = `workspaces/${workspaceId}/${randomUUID()}.${IMAGE_EXTENSIONS[contentType]}`;

  await storeFile(pathname, bytes, contentType);

  return prisma.attachment.create({
    data: {
      workspaceId,
      pathname,
      contentType,
      sizeBytes: bytes.byteLength,
      uploadedById,
      ...link,
    },
  });
}

export async function attachToRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
  bytes: Uint8Array,
) {
  const request = await getRequest(workspaceId, actor, requestId);
  if (!request) {
    throw new AttachmentError('Request not found.');
  }
  if (isFinalStatus(request.status)) {
    throw new AttachmentError('This request is closed.');
  }

  return saveAttachment(workspaceId, actor.userId, bytes, { maintenanceRequestId: request.id });
}

export async function attachReceipt(
  workspaceId: string,
  actor: MaintenanceActor,
  ledgerEntryId: string,
  bytes: Uint8Array,
) {
  if (!can(actor.role, 'payments:record')) {
    throw new AttachmentError('Only the treasurer or an admin can add receipts.');
  }

  const entry = await prisma.ledgerEntry.findFirst({
    where: { id: ledgerEntryId, workspaceId, type: 'PAYMENT' },
    select: { id: true },
  });
  if (!entry) {
    throw new AttachmentError('Payment not found.');
  }

  return saveAttachment(workspaceId, actor.userId, bytes, { ledgerEntryId: entry.id });
}

export async function getViewableAttachment(
  workspaceId: string,
  actor: MaintenanceActor,
  attachmentId: string,
) {
  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, workspaceId },
    include: { ledgerEntry: { select: { unitId: true } } },
  });
  if (!attachment) {
    return null;
  }

  if (attachment.maintenanceRequestId) {
    const request = await getRequest(workspaceId, actor, attachment.maintenanceRequestId);
    return request ? attachment : null;
  }

  if (attachment.ledgerEntry) {
    if (can(actor.role, 'payments:record')) {
      return attachment;
    }
    const livesThere = await isActiveResident(attachment.ledgerEntry.unitId, actor.userId);
    return livesThere ? attachment : null;
  }

  return null;
}
