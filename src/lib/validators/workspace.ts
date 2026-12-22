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

const workspaceName = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);

/** Onboarding asks only for the name; the address and pin can be added later. */
export const firstWorkspaceSchema = z.object({ name: workspaceName });

export const createWorkspaceSchema = z
  .object({
    name: workspaceName,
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
