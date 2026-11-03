// Validates the create and edit unit forms.
// Parse it with `parseFormData(unitSchema, formData)` in the action.
import { z } from 'zod';

export const unitSchema = z.object({
  buildingId: z.string().min(1, 'Choose a building.'),
  number: z.string().trim().min(1, 'Unit number is required.').max(20),
  floor: z.coerce.number().int().min(-5).max(200),
  areaSqm: z.coerce.number().int().min(1, 'Area must be at least 1 m².').max(10000),
  occupants: z.coerce.number().int().min(0).max(50),
});

export type UnitInput = z.infer<typeof unitSchema>;
