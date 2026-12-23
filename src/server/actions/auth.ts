'use server';

import { rejectDemoSession } from '@/server/auth/session';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { codeErrorMessage } from '@/server/auth/otp-errors';
import {
  requestPasswordResetSchema,
  signInSchema,
  signUpSchema,
  verifyEmailCodeSchema,
} from '@/lib/validators/auth';
import { SIGN_IN_PATH } from '@/lib/paths';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { getClientIp } from '@/server/request';
import type { FormState } from '@/lib/form-state';
import { parseFormData } from '@/lib/action-result';
import { getLocale } from '@/server/i18n';
import { googleSignInEnabled } from '@/server/auth/google';
import { withParams } from '@/lib/search-params';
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

async function sendVerificationCode(email: string) {
  try {
    await auth.api.sendVerificationOTP({ body: { email, type: 'email-verification' } });
  } catch (error) {
    if (!(error instanceof APIError)) {
      throw error;
    }
  }
}

/**
 * Re-sends a code to an unconfirmed email. The answer looks like a normal sign-up, so it doesn't
 * reveal which emails have accounts.
 */
async function resendToUnconfirmedAccount(email: string) {
  const limited = await checkRateLimits([rateLimitCheck('verificationEmail', email.toLowerCase())]);
  if (!limited) {
    await sendVerificationCode(email);
  }
}

export async function signUpAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  await rejectDemoSession();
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
    await resendToUnconfirmedAccount(input.value.email);
    return { verifyEmail: input.value.email, values };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: input.value.name,
        email: input.value.email,
        password: input.value.password,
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
  await rejectDemoSession();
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
  await rejectDemoSession();
  const input = parseFormData(requestPasswordResetSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const limited = await checkRateLimits([rateLimitCheck('verificationEmail', email)]);
  if (limited) {
    return { error: limited };
  }

  if (await isAwaitingVerification(email)) {
    await sendVerificationCode(email);
  }
  return { success: true, message: 'If the account still needs it, a new code is on its way.' };
}

export async function verifyEmailCodeAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  await rejectDemoSession();
  const input = parseFormData(verifyEmailCodeSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const email = input.value.email.toLowerCase();
  const limited = await checkRateLimits([rateLimitCheck('codeCheck', email)]);
  if (limited) {
    return { error: limited };
  }

  let userId: string;
  try {
    const { user } = await auth.api.verifyEmailOTP({
      body: { email, otp: input.value.code },
      headers: await headers(),
    });
    userId = user.id;
  } catch (error) {
    if (error instanceof APIError) {
      return { fieldErrors: { code: [codeErrorMessage(error)] } };
    }
    throw error;
  }

  await rememberLocale(userId, await getLocale());
  redirect(nextPathOf(formData));
}

export async function signOutAction() {
  await auth.api.signOut({
    headers: await headers(),
  });

  redirect(SIGN_IN_PATH);
}

/**
 * Starts Google sign-in. Better Auth checks the state when Google sends the person back, then goes
 * to `next`, or to the sign-in page with ?error= if it was cancelled or failed.
 */
export async function signInWithGoogleAction(formData: FormData) {
  await rejectDemoSession();
  const next = nextPathOf(formData);
  const signInPage = (error: string | null = null) =>
    withParams(SIGN_IN_PATH, {}, { [NEXT_PARAM]: next === '/' ? null : next, error });
  if (!googleSignInEnabled()) {
    redirect(signInPage());
  }

  const limited = await checkRateLimits([rateLimitCheck('signInByIp', await getClientIp())]);
  if (limited) {
    redirect(signInPage('rate_limited'));
  }

  const { url } = await auth.api.signInSocial({
    body: {
      provider: 'google',
      callbackURL: next,
      errorCallbackURL: signInPage(),
      disableRedirect: true,
    },
    headers: await headers(),
  });
  if (!url) {
    redirect(signInPage('failed'));
  }
  redirect(url);
}
