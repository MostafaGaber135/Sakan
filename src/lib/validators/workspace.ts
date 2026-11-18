import { z } from 'zod';

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

// Form fields arrive as text, and an empty one means no pin.
function coordinate(limit: number) {
  return z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.coerce.number().min(-limit).max(limit).optional(),
  );
}

export const createWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    address: z
      .string()
      .trim()
      .max(200)
      .transform((value) => value || undefined)
      .optional(),
    latitude: coordinate(MAX_LATITUDE),
    longitude: coordinate(MAX_LONGITUDE),
  })
  .refine((input) => (input.latitude === undefined) === (input.longitude === undefined), {
    message: 'Pick the location on the map again.',
    path: ['address'],
  });

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
