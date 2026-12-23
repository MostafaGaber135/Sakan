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

export type AddResidentInput = Omit<z.infer<typeof addResidentSchema>, 'movedIn'> & {
  movedIn?: string;
};

export const moveInSchema = z.object({
  movedIn: z.iso.date('Choose the move-in date.'),
});
