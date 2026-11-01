'use server';

import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { auth } from '@/server/auth/auth';
import type { FormState } from '@/lib/form-state';
import { RESET_PASSWORD_PATH, SIGN_IN_PATH } from '@/lib/paths';
import { parseFormData } from '@/lib/action-result';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { checkRateLimits, clientIp } from '@/server/rate-limit';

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
  const input = parseFormData(requestSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const success: FormState = {
    success: true,
    message: 'If an account uses this email, a reset link is on its way. Check your inbox.',
  };

  const limitedIp = await checkRateLimits([
    { key: `password-reset:ip:${await clientIp()}`, rule: RATE_LIMITS.passwordResetByIp },
  ]);
  if (limitedIp) {
    return { error: limitedIp };
  }

  const limitedEmail = await checkRateLimits([
    { key: `password-reset:email:${email}`, rule: RATE_LIMITS.passwordResetByEmail },
  ]);
  if (limitedEmail) {
    return success;
  }

  await auth.api.requestPasswordReset({
    body: { email, redirectTo: RESET_PASSWORD_PATH },
  });

  return success;
}

export async function resetPasswordAction(
  token: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = parseFormData(resetSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  try {
    await auth.api.resetPassword({ body: { newPassword: input.value.password, token } });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: 'This reset link is invalid or has expired. Ask for a new one.' };
    }
    throw error;
  }

  redirect(`${SIGN_IN_PATH}?reset=done`);
}
