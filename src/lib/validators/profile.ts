import { z } from 'zod';
import { newPasswordField, otpCodeField } from '@/lib/validators/auth';

export const nameSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: newPasswordField,
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'The new passwords do not match.',
    path: ['confirmPassword'],
  });

export const changeEmailSchema = z.object({
  newEmail: z.email('Enter a valid email.'),
});

export const confirmEmailChangeSchema = changeEmailSchema.extend({ code: otpCodeField });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
  confirm: z.literal('DELETE', 'Type DELETE to confirm.'),
});
