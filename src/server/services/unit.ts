import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { isUniqueConstraintError } from '@/server/db-errors';
import type { UnitInput } from '@/lib/validators/unit';
import { unitLabels } from '@/lib/unit-label';

export class UnitError extends DomainError {}

const DUPLICATE_NUMBER = 'This building already has a unit with this number.';

async function assertBuildingInWorkspace(workspaceId: string, buildingId: string) {
  const building = await prisma.building.findFirst({
    where: { id: buildingId, workspaceId },
    select: { id: true },
  });

  if (!building) {
    throw new UnitError('Building not found.');
  }
}

export async function listUnits(workspaceId: string) {
  return prisma.unit.findMany({
    where: { workspaceId },
    orderBy: [{ building: { createdAt: 'asc' } }, { floor: 'asc' }, { number: 'asc' }],
    include: { building: { select: { name: true } } },
  });
}

/**
 * Every unit's label across the whole workspace, so a number that repeats in another building
 * carries the building name wherever it shows, even on a page that lists only some units.
 */
export async function listUnitLabels(workspaceId: string) {
  const units = await prisma.unit.findMany({
    where: { workspaceId },
    select: { id: true, number: true, building: { select: { name: true } } },
  });
  return unitLabels(units);
}

export async function createUnit(workspaceId: string, input: UnitInput) {
  await assertBuildingInWorkspace(workspaceId, input.buildingId);

  try {
    return await prisma.unit.create({
      data: { workspaceId, ...input },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new UnitError(DUPLICATE_NUMBER);
    }
    throw error;
  }
}

export async function updateUnit(workspaceId: string, unitId: string, input: UnitInput) {
  await assertBuildingInWorkspace(workspaceId, input.buildingId);

  try {
    const result = await prisma.unit.updateMany({
      where: { id: unitId, workspaceId },
      data: input,
    });

    if (result.count === 0) {
      throw new UnitError('Unit not found.');
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new UnitError(DUPLICATE_NUMBER);
    }
    throw error;
  }
}

export async function getUnit(workspaceId: string, unitId: string) {
  return prisma.unit.findFirst({
    where: { id: unitId, workspaceId },
    include: { building: { select: { name: true } } },
  });
}

export async function countUnits(workspaceId: string) {
  return prisma.unit.count({ where: { workspaceId } });
}

export async function searchUnits(
  workspaceId: string,
  query: string,
  take: number,
  onlyUnitIds?: string[],
) {
  return prisma.unit.findMany({
    where: {
      workspaceId,
      ...(onlyUnitIds ? { id: { in: onlyUnitIds } } : {}),
      OR: [
        { number: { contains: query, mode: 'insensitive' } },
        { building: { name: { contains: query, mode: 'insensitive' } } },
      ],
    },
    orderBy: [{ building: { createdAt: 'asc' } }, { number: 'asc' }],
    take,
    select: { id: true, number: true, floor: true, building: { select: { name: true } } },
  });
}

/** Ignores case and spaces; a number can repeat across buildings. */
export async function findUnitsByNumber(workspaceId: string, number: string) {
  return prisma.unit.findMany({
    where: { workspaceId, number: { equals: number.trim(), mode: 'insensitive' } },
    include: { building: { select: { name: true } } },
    take: 5,
  });
}
