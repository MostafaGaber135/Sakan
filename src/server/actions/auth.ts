'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { signInSchema, signUpSchema } from '@/lib/validators/auth';
import { SIGN_IN_PATH } from '@/lib/paths';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';

export type AuthFormState = FormState<{ name?: string; email?: string }>;

const WRONG_CREDENTIALS = 'Email or password is incorrect.';
const EMAIL_TAKEN = 'An account with this email already exists.';

function nextPathOf(formData: FormData) {
  return safeNextPath(String(formData.get(NEXT_PARAM) ?? ''));
}

function isEmailTaken(error: APIError) {
  return /already exists/i.test(error.message);
}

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
      body: { name: input.value.name, email: input.value.email, password: input.value.password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return isEmailTaken(error)
        ? { fieldErrors: { email: [EMAIL_TAKEN] }, values }
        : { error: error.message, values };
    }
    throw error;
  }

  redirect(nextPathOf(formData));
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
      return { fieldErrors: { password: [WRONG_CREDENTIALS] }, values };
    }
    throw error;
  }

  redirect(nextPathOf(formData));
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect(SIGN_IN_PATH);
}
