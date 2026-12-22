import 'server-only';
import { prisma } from '@/server/db';
import type { CreateWorkspaceInput } from '@/lib/validators/workspace';

const DEFAULT_BUILDING_NAME = 'Main building';

/** The first building is named in the creator's language; English when none is given. */

export async function createWorkspace(
  userId: string,
  input: CreateWorkspaceInput,
  firstBuildingName = DEFAULT_BUILDING_NAME,
) {
  return prisma.workspace.create({
    data: {
      name: input.name,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      members: {
        create: { userId, role: 'ADMIN' },
      },
      buildings: {
        create: { name: firstBuildingName },
      },
    },
  });
}

/**
 * The onboarding form's workspace. A lock per person makes a double click or a second tab wait for
 * the first, which then finds the membership and returns that workspace instead of a new one.
 */
export async function createFirstWorkspace(
  userId: string,
  name: string,
  firstBuildingName = DEFAULT_BUILDING_NAME,
) {
  return prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`first-workspace:${userId}`}))`;
    const existing = await transaction.member.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { workspaceId: true },
    });
    if (existing) {
      return { workspaceId: existing.workspaceId, created: false };
    }
    const workspace = await transaction.workspace.create({
      data: {
        name,
        members: { create: { userId, role: 'ADMIN' } },
        buildings: { create: { name: firstBuildingName } },
      },
    });
    return { workspaceId: workspace.id, created: true };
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
