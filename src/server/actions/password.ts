'use server';

import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { auth } from '@/server/auth/auth';
import type { FormState } from '@/lib/form-state';

const requestSchema = z.object({
  email: z.email('Enter a valid email.'),
});

const resetSchema = z.object({
  password: z.string().min(8, 'Use at least 8 characters.').max(128),
});

export async function requestPasswordResetAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = requestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await auth.api.requestPasswordReset({
    body: { email: parsed.data.email.toLowerCase(), redirectTo: '/reset-password' },
  });

  return {
    success: true,
    message: 'If an account uses this email, a reset link is on its way. Check your inbox.',
  };
}

export async function resetPasswordAction(
  token: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await auth.api.resetPassword({ body: { newPassword: parsed.data.password, token } });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: 'This reset link is invalid or has expired. Ask for a new one.' };
    }
    throw error;
  }

  redirect('/sign-in?reset=done');
}