// Creates workspaces and looks up a user's workspaces and memberships.
// A new workspace starts with its creator as admin and one default building.
import 'server-only';
import { prisma } from '@/server/db';
import type { CreateWorkspaceInput } from '@/lib/validators/workspace';

const DEFAULT_BUILDING_NAME = 'Main building';

export async function createWorkspace(userId: string, input: CreateWorkspaceInput) {
  return prisma.workspace.create({
    data: {
      name: input.name,
      address: input.address,
      members: {
        create: { userId, role: 'ADMIN' },
      },
      buildings: {
        create: { name: DEFAULT_BUILDING_NAME },
      },
    },
  });
}

export async function listWorkspacesForUser(userId: string) {
  return prisma.workspace.findMany({
    where: {
      members: { some: { userId } },
    },
    include: {
      members: {
        where: { userId },
        select: { role: true },
      },
      _count: { select: { units: true, buildings: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getMembership(workspaceId: string, userId: string) {
  return prisma.member.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
    include: { workspace: true },
  });
}
