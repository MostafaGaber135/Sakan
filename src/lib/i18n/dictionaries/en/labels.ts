import type {
  ExpenseCategory,
  MaintenancePriority,
  MemberRole,
  ResidentType,
  SplitMethod,
} from '@/generated/prisma/client';
import type { RequestStage } from '@/lib/maintenance-list';

export const labels = {
  expenseCategories: {
    ELECTRICITY: 'Electricity',
    WATER: 'Water',
    GAS: 'Gas',
    CLEANING: 'Cleaning',
    SALARIES: 'Salaries',
    ELEVATOR: 'Elevator',
    MAINTENANCE: 'Maintenance',
    OTHER: 'Other',
  } as Record<ExpenseCategory, string>,
  splitMethods: {
    NONE: 'None',
    EQUAL: 'Equal',
    BY_AREA: 'By area',
    BY_OCCUPANTS: 'By occupants',
  } as Record<SplitMethod | 'NONE', string>,
  requestStages: {
    OPEN: 'Open',
    ASSIGNED: 'Assigned',
    IN_PROGRESS: 'In progress',
    RESOLVED: 'Resolved',
    CLOSED: 'Closed',
    CANCELLED: 'Cancelled',
  } as Record<RequestStage, string>,
  priorities: { LOW: 'Low', NORMAL: 'Normal', URGENT: 'Urgent' } as Record<
    MaintenancePriority,
    string
  >,
  balancePills: { owes: 'Owes', paid: 'Paid up', credit: 'Credit' },
  residentTypes: { OWNER: 'Owner', TENANT: 'Tenant' } as Record<ResidentType, string>,
  roleWithArticle: {
    ADMIN: 'an admin',
    TREASURER: 'the treasurer',
    STAFF: 'a staff member',
    RESIDENT: 'a resident',
  } as Record<MemberRole, string>,
  roleDuties: {
    ADMIN: 'manage everything, including members and the activity log',
    TREASURER: 'manage fees, payments and expenses',
    STAFF: 'see and work on maintenance requests',
    RESIDENT: 'see your unit, balance and statement',
  } as Record<MemberRole, string>,
};
