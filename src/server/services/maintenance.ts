import 'server-only';
import type { MemberRole } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { DomainError } from '@/lib/errors';
import { isReactionEmoji } from '@/lib/reactions';
import { can } from '@/lib/permissions';
import { allowedNextStatuses, isFinalStatus, type MaintenanceStatus } from '@/lib/maintenance';
import { assignmentNote, defaultStatusNote } from '@/lib/maintenance-detail';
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
  const personWithRole = {
    select: { ...PERSON_SELECT, memberships: { where: { workspaceId }, select: { role: true } } },
  } as const;

  return prisma.maintenanceRequest.findFirst({
    where: { id: requestId, workspaceId, ...visibleToActor(actor) },
    include: {
      unit: { select: { number: true, floor: true, building: { select: { name: true } } } },
      createdBy: { select: PERSON_SELECT },
      assignedTo: personWithRole,
      comments: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: {
          author: personWithRole,
          reactions: {
            orderBy: { createdAt: 'asc' },
            select: { emoji: true, userId: true, user: { select: { name: true } } },
          },
        },
      },
      attachments: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, createdAt: true, uploadedBy: { select: { name: true } } },
      },
    },
  });
}

export async function countAssignedRequests(workspaceId: string, userId: string) {
  return prisma.maintenanceRequest.count({
    where: { workspaceId, assignedToId: userId, status: { in: ACTIVE_STATUSES } },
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
        body: assignmentNote(assignee.user.name),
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
        body: note || defaultStatusNote(to),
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

/** Adds the person's reaction, or takes it back if they had already picked that emoji. */
export async function toggleCommentReaction(
  workspaceId: string,
  actor: MaintenanceActor,
  commentId: string,
  emoji: string,
) {
  if (!isReactionEmoji(emoji)) {
    throw new MaintenanceError('Pick one of the offered reactions.');
  }
  const comment = await prisma.maintenanceComment.findFirst({
    where: { id: commentId, request: { workspaceId, ...visibleToActor(actor) } },
    select: { id: true },
  });
  if (!comment) {
    throw new MaintenanceError('Comment not found.');
  }

  const reaction = { commentId, userId: actor.userId, emoji };
  const removed = await prisma.commentReaction.deleteMany({ where: reaction });
  if (removed.count > 0) {
    return { reacted: false };
  }
  try {
    await prisma.commentReaction.create({ data: reaction });
  } catch (error) {
    // A double click can race; the reaction exists either way.
    if (!isUniqueConstraintError(error)) {
      throw error;
    }
  }
  return { reacted: true };
}

export const ACTIVE_STATUSES: MaintenanceStatus[] = ['OPEN', 'IN_PROGRESS'];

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

export type ActiveRequestScope = 'assigned' | 'mine';

function scopeFilter(userId: string, scope: ActiveRequestScope) {
  if (scope === 'assigned') {
    return { assignedToId: userId };
  }
  return {
    OR: [{ createdById: userId }, { unit: { residents: { some: { userId, endDate: null } } } }],
  };
}

export async function listActiveRequests(
  workspaceId: string,
  userId: string,
  scope: ActiveRequestScope,
  take = 5,
) {
  return prisma.maintenanceRequest.findMany({
    where: { workspaceId, status: { in: ACTIVE_STATUSES }, ...scopeFilter(userId, scope) },
    orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }, { id: 'asc' }],
    take,
    select: {
      id: true,
      title: true,
      status: true,
      priority: true,
      assignedToId: true,
      createdAt: true,
      updatedAt: true,
      unit: { select: { number: true } },
      assignedTo: { select: { name: true } },
    },
  });
}

export async function searchMaintenanceRequests(
  workspaceId: string,
  actor: MaintenanceActor,
  query: string,
  take: number,
) {
  return prisma.maintenanceRequest.findMany({
    where: {
      workspaceId,
      AND: [visibleToActor(actor), { title: { contains: query, mode: 'insensitive' } }],
    },
    orderBy: { updatedAt: 'desc' },
    take,
    select: {
      id: true,
      title: true,
      status: true,
      assignedToId: true,
      unit: { select: { number: true } },
    },
  });
}
