'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { signInSchema, signUpSchema } from '@/lib/validators/auth';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { checkRateLimits, clientIp } from '@/server/rate-limit';

export type AuthFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  values?: { name?: string; email?: string };
};

export async function signUpAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  const values = {
    name: String(formData.get('name') ?? ''),
    email: String(formData.get('email') ?? ''),
  };

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const limited = await checkRateLimits([
    { key: `sign-up:ip:${await clientIp()}`, rule: RATE_LIMITS.signUp },
  ]);
  if (limited) {
    return { error: limited, values };
  }

  try {
    await auth.api.signUpEmail({
      body: parsed.data,
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message, values };
    }
    throw error;
  }

  redirect('/');
}

export async function signInAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  const values = { email: String(formData.get('email') ?? '') };

  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values };
  }

  const limited = await checkRateLimits([
    { key: `sign-in:ip:${await clientIp()}`, rule: RATE_LIMITS.signIn },
    { key: `sign-in:email:${parsed.data.email.toLowerCase()}`, rule: RATE_LIMITS.signIn },
  ]);
  if (limited) {
    return { error: limited, values };
  }

  try {
    await auth.api.signInEmail({
      body: parsed.data,
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message, values };
    }
    throw error;
  }

  redirect('/');
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect('/sign-in');
}