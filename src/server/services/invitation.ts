import 'server-only';
import { randomBytes } from 'node:crypto';
import { cache } from 'react';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { invitationExpiry, isInvitationUsable } from '@/lib/invitations';
import type { CreateInvitationInput } from '@/lib/validators/invitation';
import { DEMO_EMAIL_RESERVED, isDemoEmail } from '@/lib/demo';

const INVITATION_TOKEN_BYTES = 32;

export class InvitationError extends DomainError {}

export async function createInvitation(
  workspaceId: string,
  invitedById: string,
  input: CreateInvitationInput,
) {
  const email = input.email.toLowerCase();
  if (isDemoEmail(email)) {
    throw new InvitationError(DEMO_EMAIL_RESERVED);
  }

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

// Cached per request: the page and its link preview both read it.
export const getInvitationByToken = cache(async (token: string) =>
  prisma.invitation.findUnique({
    where: { token },
    include: {
      workspace: { select: { name: true, address: true } },
      invitedBy: {
        select: { id: true, name: true, avatarPathname: true, updatedAt: true, locale: true },
      },
    },
  }),
);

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

export async function listInvitationsForEmail(email: string, now = new Date()) {
  return prisma.invitation.findMany({
    where: { email: email.toLowerCase(), acceptedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      token: true,
      role: true,
      expiresAt: true,
      workspace: { select: { id: true, name: true } },
      invitedBy: { select: { name: true } },
    },
  });
}

export async function declineInvitation(token: string, user: { email: string }) {
  const invitation = await prisma.invitation.findUnique({
    where: { token },
    select: { id: true, email: true, workspaceId: true, acceptedAt: true },
  });
  if (!invitation || invitation.acceptedAt || invitation.email !== user.email.toLowerCase()) {
    throw new InvitationError('This invitation is no longer open.');
  }
  await prisma.invitation.delete({ where: { id: invitation.id } });
  return invitation;
}
