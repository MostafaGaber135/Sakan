import type { NotificationType } from '@/generated/prisma/client';
import { REQUEST_STAGE_LABELS } from '@/lib/labels';
import type { MaintenanceStatus } from '@/lib/maintenance';
import { maintenanceRequestPath, NOTIFICATIONS_PATH } from '@/lib/paths';

export const NOTIFICATION_PAGE_SIZE = 30;

export type MaintenanceEvent =
  | { type: 'MAINTENANCE_REPORTED' }
  | { type: 'MAINTENANCE_ASSIGNED' }
  | { type: 'MAINTENANCE_STATUS'; status: MaintenanceStatus }
  | { type: 'MAINTENANCE_COMMENT' };

/** Everyone who can see the request: who reported it, who works on it, and who oversees all requests. */
export type RequestAudience = {
  creatorId: string;
  assigneeId: string | null;
  overseerIds: string[];
};

const AUDIENCE_BY_TYPE: Record<NotificationType, (audience: RequestAudience) => (string | null)[]> =
  {
    MAINTENANCE_REPORTED: (audience) => audience.overseerIds,
    MAINTENANCE_ASSIGNED: (audience) => [audience.assigneeId],
    MAINTENANCE_STATUS: (audience) => [audience.creatorId, audience.assigneeId],
    MAINTENANCE_COMMENT: (audience) => [audience.creatorId, audience.assigneeId],
  };

/** Recipients for an event, without duplicates and never the person who caused it. */
export function notificationRecipients(
  type: NotificationType,
  audience: RequestAudience,
  actorId: string,
): string[] {
  const candidates = AUDIENCE_BY_TYPE[type](audience);
  const recipients = candidates.filter((id): id is string => Boolean(id) && id !== actorId);
  return [...new Set(recipients)];
}

type TitleContext = { actorName: string; requestTitle: string };

export function notificationTitle(
  event: MaintenanceEvent,
  { actorName, requestTitle }: TitleContext,
) {
  const request = `“${requestTitle}”`;
  switch (event.type) {
    case 'MAINTENANCE_REPORTED':
      return `${actorName} reported ${request}`;
    case 'MAINTENANCE_ASSIGNED':
      return `${actorName} assigned ${request} to you`;
    case 'MAINTENANCE_STATUS':
      return `${actorName} moved ${request} to ${REQUEST_STAGE_LABELS[event.status] ?? event.status}`;
    case 'MAINTENANCE_COMMENT':
      return `${actorName} commented on ${request}`;
  }
}

export function notificationHref(notification: { workspaceId: string; requestId: string | null }) {
  return notification.requestId
    ? maintenanceRequestPath(notification.workspaceId, notification.requestId)
    : NOTIFICATIONS_PATH;
}
