// Who lives in which unit, and which resident represents the unit.
// Adding residents and changing the representative run Serializable, so a unit never has two representatives.
import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { runSerializable } from '@/server/transactions';
import type { AddResidentInput } from '@/lib/validators/resident';
import { utcMidnight } from '@/lib/dates';

export class ResidentError extends DomainError {}

export async function listActiveResidents(workspaceId: string) {
  return prisma.unitResident.findMany({
    where: { endDate: null, unit: { workspaceId } },
    include: {
      user: { select: { id: true, name: true } },
      unit: { select: { number: true } },
    },
    orderBy: { startDate: 'asc' },
  });
}

function concurrentChangeError() {
  return new ResidentError('Someone else changed this unit at the same time. Please try again.');
}

export async function createResidency(workspaceId: string, input: AddResidentInput) {
  return runSerializable(async (transaction) => {
    const unit = await transaction.unit.findFirst({
      where: { id: input.unitId, workspaceId },
      select: { id: true },
    });
    if (!unit) {
      throw new ResidentError('Unit not found.');
    }

    const member = await transaction.member.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: input.userId } },
      select: { id: true },
    });
    if (!member) {
      throw new ResidentError('This user is not a member of the workspace.');
    }

    const activeResidency = await transaction.unitResident.findFirst({
      where: { unitId: input.unitId, userId: input.userId, endDate: null },
      select: { id: true },
    });
    if (activeResidency) {
      throw new ResidentError('This member already lives in this unit.');
    }

    if (input.isRepresentative) {
      await transaction.unitResident.updateMany({
        where: { unitId: input.unitId, endDate: null, isRepresentative: true },
        data: { isRepresentative: false },
      });
    }

    return transaction.unitResident.create({
      data: {
        unitId: input.unitId,
        userId: input.userId,
        type: input.type,
        isRepresentative: input.isRepresentative,
        startDate: input.movedIn ? utcMidnight(input.movedIn) : undefined,
      },
    });
  }, concurrentChangeError);
}

export async function updateUnitRepresentative(workspaceId: string, residencyId: string) {
  await runSerializable(async (transaction) => {
    const residency = await transaction.unitResident.findFirst({
      where: { id: residencyId, endDate: null, unit: { workspaceId } },
      select: { id: true, unitId: true },
    });
    if (!residency) {
      throw new ResidentError('Resident not found.');
    }

    await transaction.unitResident.updateMany({
      where: { unitId: residency.unitId, endDate: null, isRepresentative: true },
      data: { isRepresentative: false },
    });

    await transaction.unitResident.update({
      where: { id: residency.id },
      data: { isRepresentative: true },
    });
  }, concurrentChangeError);
}

export async function endResidency(workspaceId: string, residencyId: string) {
  const result = await prisma.unitResident.updateMany({
    where: { id: residencyId, endDate: null, unit: { workspaceId } },
    data: { endDate: new Date(), isRepresentative: false },
  });

  if (result.count === 0) {
    throw new ResidentError('Resident not found.');
  }
}

export async function isActiveResident(unitId: string, userId: string) {
  const residency = await prisma.unitResident.findFirst({
    where: { unitId, userId, endDate: null },
    select: { id: true },
  });
  return residency !== null;
}

export async function listUserUnits(workspaceId: string, userId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { userId, endDate: null, unit: { workspaceId } },
    orderBy: { startDate: 'asc' },
    select: {
      unit: { select: { id: true, number: true, building: { select: { name: true } } } },
    },
  });
  return residencies.map((residency) => residency.unit);
}

// One query for every workspace, so the workspace list never loads units one by one.
export async function listUserUnitsByWorkspace(userId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { userId, endDate: null },
    orderBy: { startDate: 'asc' },
    select: { unit: { select: { id: true, number: true, workspaceId: true } } },
  });

  const byWorkspace = new Map<string, { id: string; number: string }[]>();
  for (const { unit } of residencies) {
    const units = byWorkspace.get(unit.workspaceId) ?? [];
    units.push({ id: unit.id, number: unit.number });
    byWorkspace.set(unit.workspaceId, units);
  }
  return byWorkspace;
}

// One unit with its current and past residents, for the unit panel.
export async function getUnitResidents(workspaceId: string, unitId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { unitId, unit: { workspaceId } },
    orderBy: { startDate: 'asc' },
    select: {
      id: true,
      type: true,
      isRepresentative: true,
      startDate: true,
      endDate: true,
      user: { select: { id: true, name: true, avatarPathname: true, updatedAt: true } },
    },
  });
  return {
    current: residencies.filter((residency) => residency.endDate === null),
    past: residencies.filter((residency) => residency.endDate !== null),
  };
}
