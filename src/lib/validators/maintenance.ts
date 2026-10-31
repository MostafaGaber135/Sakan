import { z } from 'zod';

export const maintenanceRequestSchema = z.object({
  title: z.string().trim().min(3, 'Give the problem a short title.').max(120),
  description: z.string().trim().min(1, 'Describe the problem.').max(2000),
  priority: z.enum(['LOW', 'NORMAL', 'URGENT']).default('NORMAL'),
  unitId: z.string().transform((value) => value || null),
});

export type MaintenanceRequestInput = z.infer<typeof maintenanceRequestSchema>;