'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { signInSchema, signUpSchema } from '@/lib/validators/auth';
import { HOME_PATH, SIGN_IN_PATH } from '@/lib/paths';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';

export type AuthFormState = FormState<{ name?: string; email?: string }>;

export async function signUpAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = parseFormData(signUpSchema, formData);
  const values = {
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
  };

  if (!input.ok) {
    return { ...input.state, values };
  }

  const limited = await checkRateLimits([rateLimitCheck('signUp', await getClientIp())]);
  if (limited) {
    return { error: limited, values };
  }

  try {
    await auth.api.signUpEmail({
      body: input.value,
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message, values };
    }
    throw error;
  }

  redirect(HOME_PATH);
}

export async function signInAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = parseFormData(signInSchema, formData);
  const values = { email: String(formData.get('email') ?? '') };

  if (!input.ok) {
    return { ...input.state, values };
  }

  const limited = await checkRateLimits([
    rateLimitCheck('signInByIp', await getClientIp()),
    rateLimitCheck('signInByEmail', input.value.email.toLowerCase()),
  ]);
  if (limited) {
    return { error: limited, values };
  }

  try {
    await auth.api.signInEmail({
      body: input.value,
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message, values };
    }
    throw error;
  }

  redirect(HOME_PATH);
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect(SIGN_IN_PATH);
}
