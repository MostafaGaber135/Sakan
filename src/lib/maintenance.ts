// The maintenance request status machine and who may move a request to which status.
// Use `allowedNextStatuses` for both the UI choices and the server check, so they never drift apart.
export const MAINTENANCE_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

export const NOTICE_PARAM = 'notice';
export const PHOTO_FAILED_NOTICE = 'photo-failed';

const TRANSITIONS: Record<MaintenanceStatus, readonly MaintenanceStatus[]> = {
  OPEN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['RESOLVED', 'OPEN'],
  RESOLVED: ['CLOSED', 'IN_PROGRESS'],
  CLOSED: [],
  CANCELLED: [],
};

export function canTransition(from: MaintenanceStatus, to: MaintenanceStatus) {
  return TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: MaintenanceStatus) {
  return TRANSITIONS[from];
}

export function isFinalStatus(status: MaintenanceStatus) {
  return TRANSITIONS[status].length === 0;
}

type StatusActor = {
  isManager: boolean;
  isAssignee: boolean;
  isRequester: boolean;
};

export function allowedNextStatuses(status: MaintenanceStatus, actor: StatusActor) {
  return nextStatuses(status).filter((to) => {
    if (actor.isManager) {
      return true;
    }
    if (to === 'CANCELLED' || to === 'CLOSED') {
      return actor.isRequester;
    }
    if (status === 'RESOLVED' && to === 'IN_PROGRESS') {
      return actor.isRequester || actor.isAssignee;
    }
    return actor.isAssignee;
  });
}
