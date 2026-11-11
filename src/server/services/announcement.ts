import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { runSerializable } from '@/server/transactions';
import type { AnnouncementInput, NewAnnouncementInput } from '@/lib/validators/announcement';

export const MAX_PINNED = 3;

export class AnnouncementError extends DomainError {}

const NOT_FOUND = 'Announcement not found.';
const PIN_LIMIT_ERROR = `You can pin up to ${MAX_PINNED} announcements.`;
const CONCURRENT_PIN_ERROR = 'Someone else changed the pinned announcements. Please try again.';

async function assertRoomToPin(transaction: Prisma.TransactionClient, workspaceId: string) {
  const pinnedCount = await transaction.announcement.count({
    where: { workspaceId, pinned: true },
  });
  if (pinnedCount >= MAX_PINNED) {
    throw new AnnouncementError(PIN_LIMIT_ERROR);
  }
}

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
  input: NewAnnouncementInput,
) {
  const data = { workspaceId, createdById, title: input.title, body: input.body };
  if (!input.pinned) {
    return prisma.announcement.create({ data });
  }
  return runSerializable(
    async (transaction) => {
      await assertRoomToPin(transaction, workspaceId);
      return transaction.announcement.create({ data: { ...data, pinned: true } });
    },
    () => new AnnouncementError(CONCURRENT_PIN_ERROR),
  );
}

export async function countPinned(workspaceId: string) {
  return prisma.announcement.count({ where: { workspaceId, pinned: true } });
}

export async function listAnnouncementRecipients(workspaceId: string, exceptUserId: string) {
  const members = await prisma.member.findMany({
    where: { workspaceId, userId: { not: exceptUserId } },
    select: { user: { select: { name: true, email: true, locale: true } } },
  });
  return members.map((member) => member.user);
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

export async function updateAnnouncementPin(
  workspaceId: string,
  announcementId: string,
  pinned: boolean,
) {
  if (pinned) {
    await pinAnnouncement(workspaceId, announcementId);
  } else {
    await unpinAnnouncement(workspaceId, announcementId);
  }
}

async function unpinAnnouncement(workspaceId: string, announcementId: string) {
  const result = await prisma.announcement.updateMany({
    where: { id: announcementId, workspaceId },
    data: { pinned: false },
  });
  if (result.count === 0) {
    throw new AnnouncementError(NOT_FOUND);
  }
}

async function pinAnnouncement(workspaceId: string, announcementId: string) {
  await runSerializable(
    async (transaction) => {
      const announcement = await transaction.announcement.findFirst({
        where: { id: announcementId, workspaceId },
        select: { pinned: true },
      });
      if (!announcement) {
        throw new AnnouncementError(NOT_FOUND);
      }
      if (announcement.pinned) {
        return;
      }

      await assertRoomToPin(transaction, workspaceId);
      await transaction.announcement.update({
        where: { id: announcementId },
        data: { pinned: true },
      });
    },
    () => new AnnouncementError(CONCURRENT_PIN_ERROR),
  );
}

export async function searchAnnouncements(workspaceId: string, query: string, take: number) {
  return prisma.announcement.findMany({
    where: {
      workspaceId,
      OR: [
        { title: { contains: query, mode: 'insensitive' } },
        { body: { contains: query, mode: 'insensitive' } },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take,
    select: { id: true, title: true, createdAt: true },
  });
}
