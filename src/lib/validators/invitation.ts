import { z } from 'zod';
import { DEMO_EMAIL_RESERVED, isDemoEmail } from '@/lib/demo';
import { MEMBER_ROLES } from '@/lib/permissions';

export const createInvitationSchema = z.object({
  email: z.email('Enter a valid email').refine((email) => !isDemoEmail(email), DEMO_EMAIL_RESERVED),
  role: z.enum(MEMBER_ROLES),
});

export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
