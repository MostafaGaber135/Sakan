// The words shown for stored enum values, in one place so every screen says the same thing.
// Look values up by their database key, e.g. `EXPENSE_CATEGORY_LABELS.ELECTRICITY`.
import type {
  ExpenseCategory,
  MaintenancePriority,
  MaintenanceStatus,
  ResidentType,
  SplitMethod,
} from '@/generated/prisma/client';

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  GAS: 'Gas',
  CLEANING: 'Cleaning',
  SALARIES: 'Salaries',
  ELEVATOR: 'Elevator',
  MAINTENANCE: 'Maintenance',
  OTHER: 'Other',
};

export const SPLIT_METHOD_LABELS: Record<SplitMethod | 'NONE', string> = {
  NONE: 'None',
  EQUAL: 'Equal',
  BY_AREA: 'By area',
  BY_OCCUPANTS: 'By occupants',
};

export const MAINTENANCE_STATUS_LABELS: Record<MaintenanceStatus, string> = {
  OPEN: 'Open',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

export const MAINTENANCE_PRIORITY_LABELS: Record<MaintenancePriority, string> = {
  LOW: 'Low',
  NORMAL: 'Normal',
  URGENT: 'Urgent',
};

export const RESIDENT_TYPE_LABELS: Record<ResidentType, string> = {
  OWNER: 'Owner',
  TENANT: 'Tenant',
};
