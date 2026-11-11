import type { NotificationType } from '@/generated/prisma/client';
import { en, type Dictionary } from '@/lib/i18n/dictionaries/en';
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
  dictionary: Dictionary = en,
) {
  const text = dictionary.notifications;
  switch (event.type) {
    case 'MAINTENANCE_REPORTED':
      return text.reported(actorName, requestTitle);
    case 'MAINTENANCE_ASSIGNED':
      return text.assigned(actorName, requestTitle);
    case 'MAINTENANCE_STATUS':
      return text.moved(actorName, requestTitle, dictionary.labels.requestStages[event.status]);
    case 'MAINTENANCE_COMMENT':
      return text.commented(actorName, requestTitle);
  }
}

type StoredNotification = {
  type: NotificationType;
  statusTo: MaintenanceStatus | null;
  title: string;
  actor: { name: string } | null;
  request: { title: string } | null;
};

/** Writes a stored notification in the reader's language; rows from before keep their saved text. */
export function describeNotification(notification: StoredNotification, dictionary: Dictionary) {
  const event = eventOf(notification);
  if (!event || !notification.request) {
    return notification.title;
  }
  const actorName = notification.actor?.name ?? dictionary.common.someone;
  return notificationTitle(
    event,
    { actorName, requestTitle: notification.request.title },
    dictionary,
  );
}

function eventOf({ type, statusTo }: StoredNotification): MaintenanceEvent | null {
  if (type !== 'MAINTENANCE_STATUS') {
    return { type };
  }
  return statusTo ? { type, status: statusTo } : null;
}

export function notificationHref(notification: { workspaceId: string; requestId: string | null }) {
  return notification.requestId
    ? maintenanceRequestPath(notification.workspaceId, notification.requestId)
    : NOTIFICATIONS_PATH;
}
