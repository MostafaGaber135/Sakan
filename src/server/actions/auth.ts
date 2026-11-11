'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { requestPasswordResetSchema, signInSchema, signUpSchema } from '@/lib/validators/auth';
import { SIGN_IN_PATH } from '@/lib/paths';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';
import { getLocale } from '@/server/i18n';
import {
  isAwaitingVerification,
  rememberLocale,
  rememberLocaleForNewAccount,
} from '@/server/services/profile';

export type AuthFormState = FormState<{ name?: string; email?: string }> & {
  verifyEmail?: string;
};

const WRONG_CREDENTIALS = 'Email or password is incorrect.';
const EMAIL_NOT_VERIFIED_CODE = 'EMAIL_NOT_VERIFIED';

function nextPathOf(formData: FormData) {
  return safeNextPath(String(formData.get(NEXT_PARAM) ?? ''));
}

function isUnverified(error: APIError) {
  return error.body?.code === EMAIL_NOT_VERIFIED_CODE;
}

async function sendVerificationLink(email: string, callbackURL: string) {
  try {
    await auth.api.sendVerificationEmail({
      body: { email, callbackURL },
      headers: await headers(),
    });
  } catch (error) {
    if (!(error instanceof APIError)) {
      throw error;
    }
  }
}

/**
 * Signing up again with an email that was never confirmed sends a fresh link. The answer looks
 * the same as a new sign-up, so it does not reveal which emails have accounts.
 */
async function resendToUnconfirmedAccount(email: string, callbackURL: string) {
  const limited = await checkRateLimits([rateLimitCheck('verificationEmail', email.toLowerCase())]);
  if (!limited) {
    await sendVerificationLink(email, callbackURL);
  }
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

  if (await isAwaitingVerification(input.value.email)) {
    await resendToUnconfirmedAccount(input.value.email, nextPathOf(formData));
    return { verifyEmail: input.value.email, values };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: input.value.name,
        email: input.value.email,
        password: input.value.password,
        callbackURL: nextPathOf(formData),
      },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message, values };
    }
    throw error;
  }

  await rememberLocaleForNewAccount(input.value.email, await getLocale());
  return { verifyEmail: input.value.email, values };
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

  let userId: string;
  try {
    const { user } = await auth.api.signInEmail({
      body: { ...input.value, callbackURL: nextPathOf(formData) },
      headers: await headers(),
    });
    userId = user.id;
  } catch (error) {
    if (error instanceof APIError && isUnverified(error)) {
      return { verifyEmail: input.value.email, values };
    }
    if (error instanceof APIError) {
      return { fieldErrors: { password: [WRONG_CREDENTIALS] }, values };
    }
    throw error;
  }

  await rememberLocale(userId, await getLocale());
  redirect(nextPathOf(formData));
}

export async function resendVerificationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = parseFormData(requestPasswordResetSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([
    rateLimitCheck('verificationEmail', input.value.email.toLowerCase()),
  ]);
  if (limited) {
    return { error: limited };
  }

  await sendVerificationLink(input.value.email, nextPathOf(formData));
  return { success: true, message: 'If the account still needs it, a new link is on its way.' };
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect(SIGN_IN_PATH);
}
