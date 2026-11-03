import { z } from 'zod';
import { MEMBER_ROLES } from '@/lib/permissions';

export const updateMemberRoleSchema = z.object({
  memberId: z.string().min(1),
  role: z.enum(MEMBER_ROLES),
});

export const removeMemberSchema = z.object({
  memberId: z.string().min(1),
});
