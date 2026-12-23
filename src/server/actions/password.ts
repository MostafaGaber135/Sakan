'use server';

import { rejectDemoSession } from '@/server/auth/session';
import { isDemoEmail } from '@/lib/demo';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { codeErrorMessage } from '@/server/auth/otp-errors';
import type { FormState } from '@/lib/form-state';
import { SIGN_IN_PATH } from '@/lib/paths';
import { parseFormData } from '@/lib/action-result';
import { requestPasswordResetSchema, resetPasswordSchema } from '@/lib/validators/auth';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';

export async function requestPasswordResetAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await rejectDemoSession();
  const input = parseFormData(requestPasswordResetSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const success: FormState = {
    success: true,
    message: 'If an account uses this email, a code is on its way. Check your inbox.',
  };
  // Demo accounts have no password to reset; the answer matches an unknown email.
  if (isDemoEmail(email)) {
    return success;
  }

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

  await auth.api.requestPasswordResetEmailOTP({ body: { email } });

  return success;
}

export async function resetPasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await rejectDemoSession();
  const input = parseFormData(resetPasswordSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const limited = await checkRateLimits([rateLimitCheck('codeCheck', email)]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.resetPasswordEmailOTP({
      body: { email, otp: input.value.code, password: input.value.password },
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { fieldErrors: { code: [codeErrorMessage(error)] } };
    }
    throw error;
  }

  redirect(`${SIGN_IN_PATH}?reset=done`);
}
