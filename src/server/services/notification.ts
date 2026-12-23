import 'server-only';
import { prisma } from '@/server/db';
import { MEMBER_ROLES, can } from '@/lib/permissions';
import { isDemoUserId } from '@/lib/demo';
import {
  NOTIFICATION_PAGE_SIZE,
  notificationRecipients,
  notificationTitle,
  type MaintenanceEvent,
} from '@/lib/notifications';

type MaintenanceNotice = {
  workspaceId: string;
  requestId: string;
  actorId: string;
  event: MaintenanceEvent;
};

const OVERSEER_ROLES = MEMBER_ROLES.filter((role) => can(role, 'maintenance:view-all'));

async function loadRequestAudience(workspaceId: string, requestId: string) {
  const [request, overseers] = await Promise.all([
    prisma.maintenanceRequest.findFirst({
      where: { id: requestId, workspaceId },
      select: { title: true, createdById: true, assignedToId: true },
    }),
    prisma.member.findMany({
      where: { workspaceId, role: { in: OVERSEER_ROLES } },
      select: { userId: true },
    }),
  ]);
  return { request, overseerIds: overseers.map((member) => member.userId) };
}

async function createMaintenanceNotifications(notice: MaintenanceNotice) {
  const { request, overseerIds } = await loadRequestAudience(notice.workspaceId, notice.requestId);
  if (!request) {
    return 0;
  }

  const audience = {
    creatorId: request.createdById,
    assigneeId: request.assignedToId,
    overseerIds,
  };
  const recipients = notificationRecipients(notice.event.type, audience, notice.actorId);
  if (recipients.length === 0) {
    return 0;
  }

  const actor = await prisma.user.findUnique({
    where: { id: notice.actorId },
    select: { name: true },
  });
  const title = notificationTitle(notice.event, {
    actorName: actor?.name ?? 'Someone',
    requestTitle: request.title,
  });

  const { count } = await prisma.notification.createMany({
    data: recipients.map((userId) => ({
      userId,
      workspaceId: notice.workspaceId,
      type: notice.event.type,
      requestId: notice.requestId,
      actorId: notice.actorId,
      statusTo: notice.event.type === 'MAINTENANCE_STATUS' ? notice.event.status : null,
      title,
    })),
  });
  return count;
}

/** Best effort: a notification that fails to save is logged and never fails the action. */
export async function notifyMaintenance(notice: MaintenanceNotice) {
  try {
    return await createMaintenanceNotifications(notice);
  } catch (error) {
    console.error(`Could not create ${notice.event.type} notifications`, error);
    return 0;
  }
}

function visibleTo(userId: string) {
  return { userId, workspace: { members: { some: { userId } } } };
}

export async function listNotifications(userId: string, limit = NOTIFICATION_PAGE_SIZE) {
  return prisma.notification.findMany({
    where: visibleTo(userId),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit,
    select: {
      id: true,
      workspaceId: true,
      requestId: true,
      type: true,
      statusTo: true,
      title: true,
      readAt: true,
      request: { select: { title: true } },
      createdAt: true,
      workspace: { select: { name: true } },
      actor: { select: { id: true, name: true, avatarPathname: true, updatedAt: true } },
    },
  });
}

export async function countUnreadNotifications(userId: string) {
  return prisma.notification.count({ where: { ...visibleTo(userId), readAt: null } });
}

export async function markNotificationRead(userId: string, notificationId: string) {
  const notification = await prisma.notification.findFirst({
    where: { ...visibleTo(userId), id: notificationId },
    select: { id: true, workspaceId: true, requestId: true, readAt: true },
  });
  // Demo visitors share the account, so opening one must not change it for the next visitor.
  if (notification && !notification.readAt && !isDemoUserId(userId)) {
    await prisma.notification.update({
      where: { id: notification.id },
      data: { readAt: new Date() },
    });
  }
  return notification;
}

export async function markAllNotificationsRead(userId: string) {
  const { count } = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return count;
}
