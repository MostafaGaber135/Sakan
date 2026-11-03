// Stores image attachments for maintenance requests and payment receipts, and checks who may view them.
// Uploads are checked by magic bytes before storage; views go through `getViewableAttachment`.
import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { can } from '@/lib/permissions';
import { checkImage, imagePathname } from '@/lib/files';
import { isFinalStatus } from '@/lib/maintenance';
import { storeFile } from '@/server/storage';
import { getMaintenanceRequest, type MaintenanceActor } from '@/server/services/maintenance';
import { isActiveResident } from '@/server/services/resident';

export class AttachmentError extends DomainError {}

type AttachmentLink = { maintenanceRequestId: string } | { ledgerEntryId: string };

async function saveAttachment(
  workspaceId: string,
  uploadedById: string,
  bytes: Uint8Array,
  link: AttachmentLink,
) {
  const image = checkImage(bytes);
  if (!image.ok) {
    throw new AttachmentError(image.error);
  }
  const { contentType } = image;
  const pathname = imagePathname(`workspaces/${workspaceId}`, contentType);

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
  const request = await getMaintenanceRequest(workspaceId, actor, requestId);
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
    const request = await getMaintenanceRequest(
      workspaceId,
      actor,
      attachment.maintenanceRequestId,
    );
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
