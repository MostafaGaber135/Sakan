// Validates the invite-a-member form.
// Parse it with `parseFormData(createInvitationSchema, formData)` in the action.
import { z } from 'zod';
import { MEMBER_ROLES } from '@/lib/permissions';

export const createInvitationSchema = z.object({
  email: z.email('Enter a valid email'),
  role: z.enum(MEMBER_ROLES),
});

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
