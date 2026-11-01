import 'server-only';
import { Prisma, type MemberRole } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';

export class MemberError extends DomainError {}

export async function listMembers(workspaceId: string) {
  return prisma.member.findMany({
    where: { workspaceId },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}

async function runSerializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
  try {
    return await prisma.$transaction(fn, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      throw new MemberError('Members were changed at the same time. Please try again.');
    }
    throw error;
  }
}

async function findMemberInWorkspace(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  memberId: string,
) {
  const member = await tx.member.findFirst({
    where: { id: memberId, workspaceId },
  });
  if (!member) {
    throw new MemberError('Member not found.');
  }
  return member;
}

async function assertNotLastAdmin(tx: Prisma.TransactionClient, workspaceId: string) {
  const adminCount = await tx.member.count({
    where: { workspaceId, role: 'ADMIN' },
  });
  if (adminCount <= 1) {
    throw new MemberError('A workspace needs at least one admin.');
  }
}

export async function updateMemberRole(workspaceId: string, memberId: string, role: MemberRole) {
  return runSerializable(async (tx) => {
    const member = await findMemberInWorkspace(tx, workspaceId, memberId);

    if (member.role === 'ADMIN' && role !== 'ADMIN') {
      await assertNotLastAdmin(tx, workspaceId);
    }

    return tx.member.update({
      where: { id: member.id },
      data: { role },
    });
  });
}

export async function removeMember(workspaceId: string, memberId: string) {
  return runSerializable(async (tx) => {
    const member = await findMemberInWorkspace(tx, workspaceId, memberId);

    if (member.role === 'ADMIN') {
      await assertNotLastAdmin(tx, workspaceId);
    }

    await tx.member.delete({ where: { id: member.id } });
    return member;
  });
}
