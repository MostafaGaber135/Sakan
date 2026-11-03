// Lists members and changes or removes them without ever leaving a workspace without an admin.
// Role changes and removals run Serializable to keep the last-admin rule under races.
import 'server-only';
import type { MemberRole, Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { runSerializable } from '@/server/transactions';
import { DomainError } from '@/lib/errors';

export class MemberError extends DomainError {}

export async function listMembers(workspaceId: string) {
  return prisma.member.findMany({
    where: { workspaceId },
    include: {
      user: {
        select: { id: true, name: true, email: true, avatarPathname: true, updatedAt: true },
      },
    },
    orderBy: { createdAt: 'asc' },
  });
}

function concurrentChangeError() {
  return new MemberError('Members were changed at the same time. Please try again.');
}

async function findMemberInWorkspace(
  transaction: Prisma.TransactionClient,
  workspaceId: string,
  memberId: string,
) {
  const member = await transaction.member.findFirst({
    where: { id: memberId, workspaceId },
  });
  if (!member) {
    throw new MemberError('Member not found.');
  }
  return member;
}

async function assertNotLastAdmin(transaction: Prisma.TransactionClient, workspaceId: string) {
  const adminCount = await transaction.member.count({
    where: { workspaceId, role: 'ADMIN' },
  });
  if (adminCount <= 1) {
    throw new MemberError('A workspace needs at least one admin.');
  }
}

export async function updateMemberRole(workspaceId: string, memberId: string, role: MemberRole) {
  return runSerializable(async (transaction) => {
    const member = await findMemberInWorkspace(transaction, workspaceId, memberId);

    if (member.role === 'ADMIN' && role !== 'ADMIN') {
      await assertNotLastAdmin(transaction, workspaceId);
    }

    return transaction.member.update({
      where: { id: member.id },
      data: { role },
    });
  }, concurrentChangeError);
}

export async function removeMember(workspaceId: string, memberId: string) {
  return runSerializable(async (transaction) => {
    const member = await findMemberInWorkspace(transaction, workspaceId, memberId);

    if (member.role === 'ADMIN') {
      await assertNotLastAdmin(transaction, workspaceId);
    }

    await transaction.member.delete({ where: { id: member.id } });
    return member;
  }, concurrentChangeError);
}

export async function countMembers(workspaceId: string) {
  return prisma.member.count({ where: { workspaceId } });
}
