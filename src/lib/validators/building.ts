// Validates the new building form.
// Parse it with `parseFormData(createBuildingSchema, formData)` in the action.
import { z } from 'zod';

export const createBuildingSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
});

export type CreateBuildingInput = z.infer<typeof createBuildingSchema>;
