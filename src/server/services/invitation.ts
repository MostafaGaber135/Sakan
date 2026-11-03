// Creates, lists and accepts workspace invitations.
// Accepting claims the invitation with a conditional update, so a token works only once.
import 'server-only';
import { randomBytes } from 'node:crypto';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { invitationExpiry, isInvitationUsable } from '@/lib/invitations';
import type { CreateInvitationInput } from '@/lib/validators/invitation';

const INVITATION_TOKEN_BYTES = 32;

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
      token: newInvitationToken(),
      expiresAt: invitationExpiry(),
    },
  });
}

function newInvitationToken() {
  return randomBytes(INVITATION_TOKEN_BYTES).toString('base64url');
}

// Invitations nobody has accepted yet, expired ones included so an admin can renew or delete them.
export async function listOpenInvitations(workspaceId: string) {
  return prisma.invitation.findMany({
    where: { workspaceId, acceptedAt: null },
    orderBy: { createdAt: 'desc' },
    include: { invitedBy: { select: { name: true } } },
  });
}

export async function deleteInvitation(workspaceId: string, invitationId: string) {
  const result = await prisma.invitation.deleteMany({
    where: { id: invitationId, workspaceId, acceptedAt: null },
  });
  if (result.count === 0) {
    throw new InvitationError('This invitation was already accepted or removed.');
  }
}

// A fresh token and lifetime: the old link stops working and the new one lasts the full TTL.
export async function renewInvitation(workspaceId: string, invitationId: string) {
  const result = await prisma.invitation.updateMany({
    where: { id: invitationId, workspaceId, acceptedAt: null },
    data: { token: newInvitationToken(), expiresAt: invitationExpiry() },
  });
  if (result.count === 0) {
    throw new InvitationError('This invitation was already accepted or removed.');
  }
  return prisma.invitation.findFirstOrThrow({ where: { id: invitationId, workspaceId } });
}

export async function getInvitationByToken(token: string) {
  return prisma.invitation.findUnique({
    where: { token },
    include: { workspace: { select: { name: true } } },
  });
}

export async function acceptInvitation(token: string, user: { id: string; email: string }) {
  return prisma.$transaction(async (transaction) => {
    const invitation = await transaction.invitation.findUnique({ where: { token } });

    if (!invitation || !isInvitationUsable(invitation)) {
      throw new InvitationError('This invitation is invalid or has expired.');
    }

    if (invitation.email !== user.email.toLowerCase()) {
      throw new InvitationError('This invitation is for a different account.');
    }

    const existingMember = await transaction.member.findUnique({
      where: {
        workspaceId_userId: { workspaceId: invitation.workspaceId, userId: user.id },
      },
    });
    if (existingMember) {
      throw new InvitationError('You are already a member of this workspace.');
    }

    const claimed = await transaction.invitation.updateMany({
      where: { id: invitation.id, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new InvitationError('This invitation is invalid or has expired.');
    }

    await transaction.member.create({
      data: {
        workspaceId: invitation.workspaceId,
        userId: user.id,
        role: invitation.role,
      },
    });

    return invitation.workspaceId;
  });
}
