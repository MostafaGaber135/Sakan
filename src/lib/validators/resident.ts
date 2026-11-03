// Validates the add-resident form.
// Parse it with `parseFormData(addResidentSchema, formData)` in the action.
import { z } from 'zod';

export const addResidentSchema = z.object({
  unitId: z.string().min(1, 'Choose a unit.'),
  userId: z.string().min(1, 'Choose a member.'),
  type: z.enum(['OWNER', 'TENANT']),
  isRepresentative: z.stringbool().default(false),
});

export type AddResidentInput = z.infer<typeof addResidentSchema>;
