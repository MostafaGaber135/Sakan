import 'server-only';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { detectImageType, IMAGE_EXTENSIONS, MAX_IMAGE_BYTES } from '@/lib/files';
import { deleteFile, storeFile } from '@/server/storage';

export class ProfileError extends DomainError {}

export const DELETED_USER_NAME = 'Deleted user';

export function avatarUrl(user: { id: string; avatarPathname: string | null; updatedAt: Date }) {
  if (!user.avatarPathname) {
    return null;
  }
  return `/api/users/${user.id}/avatar?v=${user.updatedAt.getTime()}`;
}

async function removeStoredFile(pathname: string | null) {
  if (!pathname) {
    return;
  }
  try {
    await deleteFile(pathname);
  } catch (error) {
    console.error(`Could not delete ${pathname}`, error);
  }
}

export async function getProfile(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      avatarPathname: true,
      updatedAt: true,
    },
  });
}

export async function updateName(userId: string, name: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { name: name.trim() },
  });
}

export async function setAvatar(userId: string, bytes: Uint8Array) {
  if (bytes.byteLength === 0) {
    throw new ProfileError('Choose an image to upload.');
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ProfileError('The image must be 4 MB or smaller.');
  }
  const contentType = detectImageType(bytes);
  if (!contentType) {
    throw new ProfileError('Only JPEG, PNG and WebP images are allowed.');
  }

  const pathname = `avatars/${userId}/${randomUUID()}.${IMAGE_EXTENSIONS[contentType]}`;
  await storeFile(pathname, bytes, contentType);

  const previous = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarPathname: true },
  });
  const user = await prisma.user.update({
    where: { id: userId },
    data: { avatarPathname: pathname },
  });

  await removeStoredFile(previous.avatarPathname);
  return user;
}

export async function removeAvatar(userId: string) {
  const previous = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarPathname: true },
  });
  await prisma.user.update({
    where: { id: userId },
    data: { avatarPathname: null },
  });
  await removeStoredFile(previous.avatarPathname);
}

export async function getViewableAvatar(viewerId: string, userId: string) {
  if (viewerId !== userId) {
    const sharedWorkspace = await prisma.member.findFirst({
      where: {
        userId,
        workspace: { members: { some: { userId: viewerId } } },
      },
      select: { id: true },
    });
    if (!sharedWorkspace) {
      return null;
    }
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { avatarPathname: true },
  });
  return user?.avatarPathname ?? null;
}

export async function listUserSessions(userId: string) {
  return prisma.session.findMany({
    where: { userId, expiresAt: { gt: new Date() } },
    select: { id: true, userAgent: true, ipAddress: true, createdAt: true, updatedAt: true },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function revokeUserSession(userId: string, sessionId: string) {
  const { count } = await prisma.session.deleteMany({
    where: { id: sessionId, userId },
  });
  if (count === 0) {
    throw new ProfileError('Session not found.');
  }
}

export async function deleteAccount(userId: string) {
  let avatarPathname: string | null = null;

  try {
    await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });

        const adminships = await tx.member.findMany({
          where: { userId, role: 'ADMIN' },
          select: { workspaceId: true, workspace: { select: { name: true } } },
        });
        for (const adminship of adminships) {
          const admins = await tx.member.count({
            where: { workspaceId: adminship.workspaceId, role: 'ADMIN' },
          });
          if (admins <= 1) {
            throw new ProfileError(
              `You are the last admin of ${adminship.workspace.name}. Make another member an admin first.`,
            );
          }
        }

        await tx.unitResident.updateMany({
          where: { userId, endDate: null },
          data: { endDate: new Date(), isRepresentative: false },
        });
        await tx.member.deleteMany({ where: { userId } });
        await tx.invitation.deleteMany({ where: { email: user.email, acceptedAt: null } });
        await tx.session.deleteMany({ where: { userId } });
        await tx.account.deleteMany({ where: { userId } });
        await tx.verification.deleteMany({ where: { identifier: user.email } });

        await tx.user.update({
          where: { id: userId },
          data: {
            name: DELETED_USER_NAME,
            email: `deleted-${userId}@deleted.invalid`,
            emailVerified: false,
            image: null,
            avatarPathname: null,
          },
        });

        avatarPathname = user.avatarPathname;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new ProfileError('Your account was changed at the same time. Please try again.');
    }
    throw error;
  }

  await removeStoredFile(avatarPathname);
}
