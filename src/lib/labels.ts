import type {
  ExpenseCategory,
  MaintenancePriority,
  ResidentType,
  SplitMethod,
} from '@/generated/prisma/client';
import type { RequestStage } from '@/lib/maintenance-list';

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

export const REQUEST_STAGE_LABELS: Record<RequestStage, string> = {
  OPEN: 'Open',
  ASSIGNED: 'Assigned',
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
