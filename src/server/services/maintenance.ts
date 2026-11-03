// Maintenance requests: reporting, visibility, assignment, status changes and comments.
// Pass a `MaintenanceActor`; residents only see requests for their units or the common areas.
import 'server-only';
import type { MemberRole } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { can } from '@/lib/permissions';
import { allowedNextStatuses, isFinalStatus, type MaintenanceStatus } from '@/lib/maintenance';
import type { MaintenanceRequestInput } from '@/lib/validators/maintenance';
import { isActiveResident } from '@/server/services/resident';

export class MaintenanceError extends DomainError {}

const ASSIGNABLE_ROLES: readonly MemberRole[] = ['STAFF', 'ADMIN'];

export type MaintenanceActor = {
  userId: string;
  role: MemberRole;
};

function visibleToActor(actor: MaintenanceActor) {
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

async function assertCanReportForUnit(
  workspaceId: string,
  actor: MaintenanceActor,
  unitId: string,
) {
  const unit = await prisma.unit.findFirst({
    where: { id: unitId, workspaceId },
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

// RESOLVED stamps the time, CLOSED keeps the existing stamp, any other status clears it.
function resolvedAtFor(status: MaintenanceStatus) {
  if (status === 'RESOLVED') {
    return new Date();
  }
  return status === 'CLOSED' ? undefined : null;
}

export async function createMaintenanceRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  input: MaintenanceRequestInput,
) {
  if (input.unitId) {
    await assertCanReportForUnit(workspaceId, actor, input.unitId);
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

const PERSON_SELECT = {
  id: true,
  name: true,
  avatarPathname: true,
  updatedAt: true,
} as const;

export async function listMaintenanceRequests(workspaceId: string, actor: MaintenanceActor) {
  return prisma.maintenanceRequest.findMany({
    where: { workspaceId, ...visibleToActor(actor) },
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    include: {
      unit: { select: { number: true, building: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      assignedTo: { select: PERSON_SELECT },
      _count: { select: { attachments: true, comments: { where: { statusTo: null } } } },
    },
  });
}

export async function listAssignees(workspaceId: string) {
  const members = await prisma.member.findMany({
    where: { workspaceId, role: { in: [...ASSIGNABLE_ROLES] } },
    select: { role: true, user: { select: { id: true, name: true } } },
    orderBy: { user: { name: 'asc' } },
  });
  return members.map((member) => ({ ...member.user, role: member.role }));
}

export async function getMaintenanceRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
) {
  return prisma.maintenanceRequest.findFirst({
    where: { id: requestId, workspaceId, ...visibleToActor(actor) },
    include: {
      unit: { select: { number: true, building: { select: { name: true } } } },
      createdBy: { select: { name: true } },
      assignedTo: { select: { name: true } },
      comments: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: { author: { select: { name: true } } },
      },
      attachments: { orderBy: { createdAt: 'asc' }, select: { id: true } },
    },
  });
}

export async function assignMaintenanceRequest(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
  assigneeId: string,
) {
  if (!can(actor.role, 'maintenance:manage')) {
    throw new MaintenanceError('Only an admin can assign requests.');
  }

  const assignee = await prisma.member.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: assigneeId } },
    include: { user: { select: { name: true } } },
  });
  if (!assignee || !ASSIGNABLE_ROLES.includes(assignee.role)) {
    throw new MaintenanceError('Choose a staff member.');
  }

  await prisma.$transaction(async (transaction) => {
    const result = await transaction.maintenanceRequest.updateMany({
      where: { id: requestId, workspaceId, status: { notIn: ['CLOSED', 'CANCELLED'] } },
      data: { assignedToId: assigneeId },
    });
    if (result.count === 0) {
      throw new MaintenanceError('Request not found or already closed.');
    }

    await transaction.maintenanceComment.create({
      data: {
        requestId,
        authorId: actor.userId,
        body: `Assigned to ${assignee.user.name}`,
      },
    });
  });
}

export async function updateMaintenanceStatus(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
  to: MaintenanceStatus,
  note: string,
) {
  const request = await prisma.maintenanceRequest.findFirst({
    where: { id: requestId, workspaceId, ...visibleToActor(actor) },
    select: { status: true, createdById: true, assignedToId: true },
  });
  if (!request) {
    throw new MaintenanceError('Request not found.');
  }

  const allowed = allowedNextStatuses(request.status, {
    isManager: can(actor.role, 'maintenance:manage'),
    isAssignee: request.assignedToId === actor.userId,
    isRequester: request.createdById === actor.userId,
  });
  if (!allowed.includes(to)) {
    throw new MaintenanceError('You cannot move this request to that status.');
  }

  await prisma.$transaction(async (transaction) => {
    const result = await transaction.maintenanceRequest.updateMany({
      where: { id: requestId, workspaceId, status: request.status },
      data: { status: to, resolvedAt: resolvedAtFor(to) },
    });
    if (result.count === 0) {
      throw new MaintenanceError('Someone else changed this request. Refresh and try again.');
    }

    await transaction.maintenanceComment.create({
      data: {
        requestId,
        authorId: actor.userId,
        body: note || `Status changed to ${to}`,
        statusTo: to,
      },
    });
  });
}

export async function createMaintenanceComment(
  workspaceId: string,
  actor: MaintenanceActor,
  requestId: string,
  body: string,
) {
  const request = await prisma.maintenanceRequest.findFirst({
    where: { id: requestId, workspaceId, ...visibleToActor(actor) },
    select: { status: true },
  });
  if (!request) {
    throw new MaintenanceError('Request not found.');
  }
  if (isFinalStatus(request.status)) {
    throw new MaintenanceError('This request is closed.');
  }

  return prisma.maintenanceComment.create({
    data: { requestId, authorId: actor.userId, body },
  });
}

const ACTIVE_STATUSES: MaintenanceStatus[] = ['OPEN', 'IN_PROGRESS'];

export async function countActiveRequests(
  workspaceId: string,
  actor: MaintenanceActor,
  options: { assignedToActor?: boolean } = {},
) {
  return prisma.maintenanceRequest.count({
    where: {
      workspaceId,
      status: { in: ACTIVE_STATUSES },
      ...visibleToActor(actor),
      ...(options.assignedToActor ? { assignedToId: actor.userId } : {}),
    },
  });
}
