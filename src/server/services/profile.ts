import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { runSerializable } from '@/server/transactions';
import { DomainError } from '@/lib/errors';
import { avatarPath } from '@/lib/paths';
import type { Locale } from '@/lib/i18n';
import { checkImage, imagePathname } from '@/lib/files';
import { deleteFile, storeFile } from '@/server/storage';

export class ProfileError extends DomainError {}

export const DELETED_USER_NAME = 'Deleted user';

function deletedUserEmail(userId: string) {
  return `deleted-${userId}@deleted.invalid`;
}

export function getAvatarUrl(user: { id: string; avatarPathname: string | null; updatedAt: Date }) {
  if (!user.avatarPathname) {
    return null;
  }
  return avatarPath(user.id, user.updatedAt.getTime());
}

async function deleteStoredFile(pathname: string | null) {
  if (!pathname) {
    return;
  }
  try {
    await deleteFile(pathname);
  } catch (error) {
    console.error(`Could not delete ${pathname}`, error);
  }
}

/** Remembers the language this person reads, for emails and notifications sent to them later. */
export async function rememberLocale(userId: string, locale: Locale) {
  await prisma.user.updateMany({ where: { id: userId, NOT: { locale } }, data: { locale } });
}

/** Sets the language of a just-created account; never overwrites one already known. */
export async function rememberLocaleForNewAccount(email: string, locale: Locale) {
  await prisma.user.updateMany({
    where: { email: email.toLowerCase(), locale: null },
    data: { locale },
  });
}

/** An account exists for this email and its owner has not confirmed it yet. */
export async function isAwaitingVerification(email: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { emailVerified: true },
  });
  return user !== null && !user.emailVerified;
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

export async function updateUserName(userId: string, name: string) {
  return prisma.user.update({
    where: { id: userId },
    data: { name: name.trim() },
  });
}

export async function updateAvatar(userId: string, bytes: Uint8Array) {
  const image = checkImage(bytes);
  if (!image.ok) {
    throw new ProfileError(image.error);
  }
  const { contentType } = image;
  const pathname = imagePathname(`avatars/${userId}`, contentType);
  await storeFile(pathname, bytes, contentType);

  const previous = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarPathname: true },
  });
  const user = await prisma.user.update({
    where: { id: userId },
    data: { avatarPathname: pathname },
  });

  await deleteStoredFile(previous.avatarPathname);
  return user;
}

export async function deleteAvatar(userId: string) {
  const previous = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { avatarPathname: true },
  });
  await prisma.user.update({
    where: { id: userId },
    data: { avatarPathname: null },
  });
  await deleteStoredFile(previous.avatarPathname);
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

async function assertNotLastAdminAnywhere(transaction: Prisma.TransactionClient, userId: string) {
  const adminships = await transaction.member.findMany({
    where: { userId, role: 'ADMIN' },
    select: { workspaceId: true, workspace: { select: { name: true } } },
  });
  for (const adminship of adminships) {
    const admins = await transaction.member.count({
      where: { workspaceId: adminship.workspaceId, role: 'ADMIN' },
    });
    if (admins <= 1) {
      throw new ProfileError(
        `You are the last admin of ${adminship.workspace.name}. Make another member an admin first.`,
      );
    }
  }
}

async function detachUser(
  transaction: Prisma.TransactionClient,
  user: { id: string; email: string },
) {
  await transaction.unitResident.updateMany({
    where: { userId: user.id, endDate: null },
    data: { endDate: new Date(), isRepresentative: false },
  });
  await transaction.member.deleteMany({ where: { userId: user.id } });
  await transaction.conversationParticipant.deleteMany({ where: { userId: user.id } });
  await transaction.invitation.deleteMany({ where: { email: user.email, acceptedAt: null } });
  await transaction.session.deleteMany({ where: { userId: user.id } });
  await transaction.account.deleteMany({ where: { userId: user.id } });
  await transaction.verification.deleteMany({ where: { identifier: user.email } });
}

async function anonymizeUser(transaction: Prisma.TransactionClient, userId: string) {
  await transaction.user.update({
    where: { id: userId },
    data: {
      name: DELETED_USER_NAME,
      email: deletedUserEmail(userId),
      emailVerified: false,
      image: null,
      avatarPathname: null,
    },
  });
}

export async function deleteAccount(userId: string) {
  const avatarPathname = await runSerializable(
    async (transaction) => {
      const user = await transaction.user.findUniqueOrThrow({ where: { id: userId } });
      await assertNotLastAdminAnywhere(transaction, userId);
      await detachUser(transaction, user);
      await anonymizeUser(transaction, userId);
      return user.avatarPathname;
    },
    () => new ProfileError('Your account was changed at the same time. Please try again.'),
  );

  await deleteStoredFile(avatarPathname);
}

const PASSWORD_PROVIDER = 'credential';

export async function getPasswordChangedAt(userId: string) {
  const account = await prisma.account.findFirst({
    where: { userId, providerId: PASSWORD_PROVIDER },
    select: { updatedAt: true },
  });
  return account?.updatedAt ?? null;
}

export async function listSoleAdminWorkspaces(userId: string) {
  const adminships = await prisma.member.findMany({
    where: { userId, role: 'ADMIN' },
    select: {
      workspace: {
        select: {
          id: true,
          name: true,
          _count: { select: { members: { where: { role: 'ADMIN' } } } },
        },
      },
    },
  });
  return adminships
    .map((adminship) => adminship.workspace)
    .filter((workspace) => workspace._count.members <= 1)
    .map(({ id, name }) => ({ id, name }));
}
