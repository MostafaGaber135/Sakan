// Validates the maintenance request, assignment, status change and comment forms.
// Parse each form with `parseFormData` in the matching maintenance action.
import { z } from 'zod';

export const maintenanceRequestSchema = z.object({
  title: z.string().trim().min(3, 'Give the problem a short title.').max(120),
  description: z.string().trim().min(1, 'Describe the problem.').max(2000),
  priority: z.enum(['LOW', 'NORMAL', 'URGENT']).default('NORMAL'),
  unitId: z.string().transform((value) => value || null),
});

export type MaintenanceRequestInput = z.infer<typeof maintenanceRequestSchema>;

import { MAINTENANCE_STATUSES } from '@/lib/maintenance';

export const assignSchema = z.object({
  assigneeId: z.string().min(1, 'Choose a staff member.'),
});

export const statusChangeSchema = z.object({
  status: z.enum(MAINTENANCE_STATUSES),
  note: z.string().trim().max(1000).default(''),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Write a comment.').max(2000),
});
