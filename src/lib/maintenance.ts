export const MAINTENANCE_STATUSES = [
    'OPEN',
    'IN_PROGRESS',
    'RESOLVED',
    'CLOSED',
    'CANCELLED',
  ] as const;
  
  export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];
  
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