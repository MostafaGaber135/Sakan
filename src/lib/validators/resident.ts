// Validates the add-resident form, including the optional move-in date.
// Parse it with `parseFormData(addResidentSchema, formData)` in the action.
import { z } from 'zod';

export const addResidentSchema = z.object({
  unitId: z.string().min(1, 'Choose a unit.'),
  userId: z.string().min(1, 'Choose a member.'),
  type: z.enum(['OWNER', 'TENANT']),
  isRepresentative: z.stringbool().default(false),
  movedIn: z
    .union([z.iso.date('Choose the move-in date.'), z.literal('')])
    .optional()
    .transform((value) => value || undefined),
});

// The move-in date is optional: without it the residency starts today.
export type AddResidentInput = Omit<z.infer<typeof addResidentSchema>, 'movedIn'> & {
  movedIn?: string;
};
