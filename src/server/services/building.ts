// Lists and creates buildings inside a workspace.
// Building names are unique per workspace.
import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { isUniqueConstraintError } from '@/server/db-errors';
import type { CreateBuildingInput } from '@/lib/validators/building';

export class BuildingError extends DomainError {}

export async function listBuildings(workspaceId: string) {
  return prisma.building.findMany({
    where: { workspaceId },
    orderBy: { createdAt: 'asc' },
  });
}

export async function createBuilding(workspaceId: string, input: CreateBuildingInput) {
  try {
    return await prisma.building.create({
      data: { workspaceId, name: input.name },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new BuildingError('A building with this name already exists.');
    }
    throw error;
  }
}
