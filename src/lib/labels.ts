import type {
  ExpenseCategory,
  MaintenancePriority,
  MemberRole,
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

export const ROLE_WITH_ARTICLE: Record<MemberRole, string> = {
  ADMIN: 'an admin',
  TREASURER: 'the treasurer',
  STAFF: 'a staff member',
  RESIDENT: 'a resident',
};

export const ROLE_DUTIES: Record<MemberRole, string> = {
  ADMIN: 'manage everything, including members and the activity log',
  TREASURER: 'manage fees, payments and expenses',
  STAFF: 'see and work on maintenance requests',
  RESIDENT: 'see your unit, balance and statement',
};
