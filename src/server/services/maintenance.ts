import 'server-only';
import { prisma } from '@/server/db';
import { can } from '@/lib/permissions';
import type { MaintenanceRequestInput } from '@/lib/validators/maintenance';
import { isActiveResident } from '@/server/services/resident';

export class MaintenanceError extends Error {}

export type MaintenanceActor = {
  userId: string;
  role: Parameters<typeof can>[0];
};

function visibleTo(actor: MaintenanceActor) {
  if (can(actor.role, 'maintenance:view-all')) {
    return {};
  }
  return {
    OR: [
      { createdById: actor.userId },
      { unitId: null },
      { unit: { residents: { some: { userId: actor.userId, endDate: null } } } },
    ],
  };
}

export async function createRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  input: MaintenanceRequestInput,
) {
  if (input.unitId) {
    const unit = await prisma.unit.findFirst({
      where: { id: input.unitId, workspaceId },
      select: { id: true },
    });
    if (!unit) {
      throw new MaintenanceError('Unit not found.');
    }

    const isManager = can(actor.role, 'maintenance:view-all');
    if (!isManager && !(await isActiveResident(unit.id, actor.userId))) {
      throw new MaintenanceError('You can only report problems in your own unit.');
    }
  }

  return prisma.maintenanceRequest.create({
    data: {
      workspaceId,
      unitId: input.unitId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      createdById: actor.userId,
    },
  });
}

export async function listRequests(workspaceId: string, actor: MaintenanceActor) {
  return prisma.maintenanceRequest.findMany({
    where: { workspaceId, ...visibleTo(actor) },
    orderBy: { createdAt: 'desc' },
    include: {
      unit: { select: { number: true, building: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      assignedTo: { select: { name: true } },
    },
  });
}

export async function getRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
) {
  return prisma.maintenanceRequest.findFirst({
    where: { id: requestId, workspaceId, ...visibleTo(actor) },
    include: {
      unit: { select: { number: true, building: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      assignedTo: { select: { name: true } },
      comments: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: { author: { select: { name: true } } },
      },
    },
  });
}