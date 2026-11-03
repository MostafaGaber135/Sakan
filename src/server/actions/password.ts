'use server';

import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import type { FormState } from '@/lib/form-state';
import { RESET_PASSWORD_PATH, SIGN_IN_PATH } from '@/lib/paths';
import { parseFormData } from '@/lib/action-result';
import { requestPasswordResetSchema, resetPasswordSchema } from '@/lib/validators/auth';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';

export async function requestPasswordResetAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = parseFormData(requestPasswordResetSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const success: FormState = {
    success: true,
    message: 'If an account uses this email, a reset link is on its way. Check your inbox.',
  };

  const limitedIp = await checkRateLimits([
    rateLimitCheck('passwordResetByIp', await getClientIp()),
  ]);
  if (limitedIp) {
    return { error: limitedIp };
  }

  const limitedEmail = await checkRateLimits([rateLimitCheck('passwordResetByEmail', email)]);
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
  const input = parseFormData(resetPasswordSchema, formData);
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
