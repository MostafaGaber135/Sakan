import 'server-only';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import type { CreateInvitationInput } from '@/lib/validators/invitation';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export class InvitationError extends DomainError {}

export async function createInvitation(
  workspaceId: string,
  invitedById: string,
  input: CreateInvitationInput,
) {
  const email = input.email.toLowerCase();

  const existingMember = await prisma.member.findFirst({
    where: { workspaceId, user: { email } },
  });
  if (existingMember) {
    throw new InvitationError('This person is already a member.');
  }

  const pendingInvitation = await prisma.invitation.findFirst({
    where: {
      workspaceId,
      email,
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
  });
  if (pendingInvitation) {
    throw new InvitationError('This person already has a pending invitation.');
  }

  return prisma.invitation.create({
    data: {
      workspaceId,
      invitedById,
      email,
      role: input.role,
      token: randomBytes(32).toString('base64url'),
      expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
    },
  });
}

export async function listPendingInvitations(workspaceId: string) {
  return prisma.invitation.findMany({
    where: {
      workspaceId,
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'desc' },
  });
}

type InvitationStatus = {
  acceptedAt: Date | null;
  expiresAt: Date;
};

export function isInvitationUsable(invitation: InvitationStatus) {
  return invitation.acceptedAt === null && invitation.expiresAt > new Date();
}

export async function getInvitationByToken(token: string) {
  return prisma.invitation.findUnique({
    where: { token },
    include: { workspace: { select: { name: true } } },
  });
}

export async function acceptInvitation(token: string, user: { id: string; email: string }) {
  return prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.findUnique({ where: { token } });

    if (!invitation || !isInvitationUsable(invitation)) {
      throw new InvitationError('This invitation is invalid or has expired.');
    }

    if (invitation.email !== user.email.toLowerCase()) {
      throw new InvitationError('This invitation is for a different account.');
    }

    const existingMember = await tx.member.findUnique({
      where: {
        workspaceId_userId: { workspaceId: invitation.workspaceId, userId: user.id },
      },
    });
    if (existingMember) {
      throw new InvitationError('You are already a member of this workspace.');
    }

    const claimed = await tx.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new InvitationError('This invitation is invalid or has expired.');
    }

    await tx.member.create({
      data: {
        workspaceId: invitation.workspaceId,
        userId: user.id,
        role: invitation.role,
      },
    });

    return invitation.workspaceId;
  });
}
