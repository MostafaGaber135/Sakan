import 'server-only';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { isSerializationError } from '@/server/db-errors';
import type { AddResidentInput } from '@/lib/validators/resident';

export class ResidentError extends DomainError {}

const CONCURRENT_CHANGE = 'Someone else changed this unit at the same time. Please try again.';

export async function listActiveResidents(workspaceId: string) {
  return prisma.unitResident.findMany({
    where: { endDate: null, unit: { workspaceId } },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { startDate: 'asc' },
  });
}

export async function addResident(workspaceId: string, input: AddResidentInput) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const unit = await tx.unit.findFirst({
          where: { id: input.unitId, workspaceId },
          select: { id: true },
        });
        if (!unit) {
          throw new ResidentError('Unit not found.');
        }

        const member = await tx.member.findUnique({
          where: { workspaceId_userId: { workspaceId, userId: input.userId } },
          select: { id: true },
        });
        if (!member) {
          throw new ResidentError('This user is not a member of the workspace.');
        }

        const activeResidency = await tx.unitResident.findFirst({
          where: { unitId: input.unitId, userId: input.userId, endDate: null },
          select: { id: true },
        });
        if (activeResidency) {
          throw new ResidentError('This member already lives in this unit.');
        }

        if (input.isRepresentative) {
          await tx.unitResident.updateMany({
            where: { unitId: input.unitId, endDate: null, isRepresentative: true },
            data: { isRepresentative: false },
          });
        }

        return tx.unitResident.create({
          data: {
            unitId: input.unitId,
            userId: input.userId,
            type: input.type,
            isRepresentative: input.isRepresentative,
          },
        });
      },
      { isolationLevel: 'Serializable' },
    );
  } catch (error) {
    if (isSerializationError(error)) {
      throw new ResidentError(CONCURRENT_CHANGE);
    }
    throw error;
  }
}

export async function setRepresentative(workspaceId: string, residencyId: string) {
  try {
    await prisma.$transaction(
      async (tx) => {
        const residency = await tx.unitResident.findFirst({
          where: { id: residencyId, endDate: null, unit: { workspaceId } },
          select: { id: true, unitId: true },
        });
        if (!residency) {
          throw new ResidentError('Resident not found.');
        }

        await tx.unitResident.updateMany({
          where: { unitId: residency.unitId, endDate: null, isRepresentative: true },
          data: { isRepresentative: false },
        });

        await tx.unitResident.update({
          where: { id: residency.id },
          data: { isRepresentative: true },
        });
      },
      { isolationLevel: 'Serializable' },
    );
  } catch (error) {
    if (isSerializationError(error)) {
      throw new ResidentError(CONCURRENT_CHANGE);
    }
    throw error;
  }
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

export async function listMyUnits(workspaceId: string, userId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { userId, endDate: null, unit: { workspaceId } },
    orderBy: { startDate: 'asc' },
    select: {
      unit: { select: { id: true, number: true, building: { select: { name: true } } } },
    },
  });
  return residencies.map((residency) => residency.unit);
}
