import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { isSerializationError } from '@/server/db-errors';
import type { AnnouncementInput } from '@/lib/validators/announcement';

export const MAX_PINNED = 3;

export class AnnouncementError extends DomainError {}

const NOT_FOUND = 'Announcement not found.';

export async function listAnnouncements(
  workspaceId: string,
  options: { pinnedOnly?: boolean } = {},
) {
  return prisma.announcement.findMany({
    where: { workspaceId, ...(options.pinnedOnly ? { pinned: true } : {}) },
    orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    include: { createdBy: { select: { name: true } } },
  });
}

export async function createAnnouncement(
  workspaceId: string,
  createdById: string,
  input: AnnouncementInput,
) {
  return prisma.announcement.create({
    data: { workspaceId, createdById, title: input.title, body: input.body },
  });
}

export async function updateAnnouncement(
  workspaceId: string,
  announcementId: string,
  input: AnnouncementInput,
) {
  const result = await prisma.announcement.updateMany({
    where: { id: announcementId, workspaceId },
    data: { title: input.title, body: input.body },
  });
  if (result.count === 0) {
    throw new AnnouncementError(NOT_FOUND);
  }
}

export async function deleteAnnouncement(workspaceId: string, announcementId: string) {
  const result = await prisma.announcement.deleteMany({
    where: { id: announcementId, workspaceId },
  });
  if (result.count === 0) {
    throw new AnnouncementError(NOT_FOUND);
  }
}

export async function setPinned(workspaceId: string, announcementId: string, pinned: boolean) {
  if (!pinned) {
    const result = await prisma.announcement.updateMany({
      where: { id: announcementId, workspaceId },
      data: { pinned: false },
    });
    if (result.count === 0) {
      throw new AnnouncementError(NOT_FOUND);
    }
    return;
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const announcement = await tx.announcement.findFirst({
          where: { id: announcementId, workspaceId },
          select: { pinned: true },
        });
        if (!announcement) {
          throw new AnnouncementError(NOT_FOUND);
        }
        if (announcement.pinned) {
          return;
        }

        const pinnedCount = await tx.announcement.count({
          where: { workspaceId, pinned: true },
        });
        if (pinnedCount >= MAX_PINNED) {
          throw new AnnouncementError(`You can pin up to ${MAX_PINNED} announcements.`);
        }

        await tx.announcement.update({
          where: { id: announcementId },
          data: { pinned: true },
        });
      },
      { isolationLevel: 'Serializable' },
    );
  } catch (error) {
    if (isSerializationError(error)) {
      throw new AnnouncementError(
        'Someone else changed the pinned announcements. Please try again.',
      );
    }
    throw error;
  }
}
