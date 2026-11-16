'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { auth } from '@/server/auth/auth';
import { getSession, requireUser } from '@/server/auth/session';
import type { FormState } from '@/lib/form-state';
import { HOME_PATH, PROFILE_PATH, SIGN_IN_PATH } from '@/lib/paths';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { readUploadedBytes } from '@/lib/uploads';
import { rateLimitCheck } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import { sendEmailAfterResponse } from '@/server/email';
import { requesterEmailLanguage } from '@/server/email-language';
import { passwordChangedEmail } from '@/lib/emails';
import { changeEmailErrorMessage } from '@/server/auth/otp-errors';
import {
  changeEmailSchema,
  confirmEmailChangeSchema,
  changePasswordSchema,
  deleteAccountSchema,
  nameSchema,
} from '@/lib/validators/profile';
import {
  deleteAccount,
  deleteAvatar,
  revokeUserSession,
  updateAvatar,
  updateUserName,
} from '@/server/services/profile';

const AVATAR_FIELD = 'avatar';
const AUTH_COOKIE_MARKER = 'better-auth.';
const SECURE_COOKIE_PREFIX = '__Secure-';

export async function updateNameAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(nameSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  await updateUserName(user.id, input.value.name);

  revalidatePath(HOME_PATH, 'layout');
  return { success: true, message: 'Name saved.' };
}

export async function uploadAvatarAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const limited = await checkRateLimits([rateLimitCheck('upload', user.id)]);
  if (limited) {
    return { error: limited };
  }

  const bytes = (await readUploadedBytes(formData, AVATAR_FIELD)) ?? new Uint8Array();
  const result = await tryDomainOperation(() => updateAvatar(user.id, bytes));
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(HOME_PATH, 'layout');
  return { success: true, message: 'Photo updated.' };
}

export async function removeAvatarAction(): Promise<FormState> {
  const user = await requireUser();

  await deleteAvatar(user.id);

  revalidatePath(HOME_PATH, 'layout');
  return { success: true };
}

export async function changePasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(changePasswordSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([rateLimitCheck('passwordCheck', user.id)]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: input.value.currentPassword,
        newPassword: input.value.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: 'Your current password is not correct.' };
    }
    throw error;
  }

  sendEmailAfterResponse({
    to: user.email,
    ...passwordChangedEmail({ name: user.name }, await requesterEmailLanguage(user.id)),
  });

  revalidatePath(PROFILE_PATH);
  return { success: true, message: 'Password changed. You were signed out on every other device.' };
}

export async function changeEmailAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(changeEmailSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([rateLimitCheck('changeEmail', user.id)]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.requestEmailChangeEmailOTP({
      body: { newEmail: input.value.newEmail.toLowerCase() },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: error.message };
    }
    throw error;
  }

  return {
    success: true,
    message: 'We sent a code to the new email. Enter it below to finish the change.',
  };
}

export async function confirmEmailChangeAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(confirmEmailChangeSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([rateLimitCheck('codeCheck', user.email.toLowerCase())]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.changeEmailEmailOTP({
      body: { newEmail: input.value.newEmail.toLowerCase(), otp: input.value.code },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { fieldErrors: { code: [changeEmailErrorMessage(error)] } };
    }
    throw error;
  }

  revalidatePath(HOME_PATH, 'layout');
  return { success: true, message: 'Email changed. Sign in with the new one from now on.' };
}

export async function revokeSessionAction(sessionId: string): Promise<FormState> {
  const session = await getSession();
  if (!session) {
    redirect(SIGN_IN_PATH);
  }
  if (session.session.id === sessionId) {
    return { error: 'Use Sign out to end the session on this device.' };
  }

  const result = await tryDomainOperation(() => revokeUserSession(session.user.id, sessionId));
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(PROFILE_PATH);
  return { success: true };
}

export async function revokeOtherSessionsAction(): Promise<FormState> {
  await requireUser();

  await auth.api.revokeOtherSessions({ headers: await headers() });

  revalidatePath(PROFILE_PATH);
  return { success: true, message: 'Signed out on every other device.' };
}

export async function deleteAccountAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(deleteAccountSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([rateLimitCheck('passwordCheck', user.id)]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.verifyPassword({
      body: { password: input.value.password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: 'Your password is not correct.' };
    }
    throw error;
  }

  const result = await tryDomainOperation(() => deleteAccount(user.id));
  if (!result.ok) {
    return result.state;
  }

  await clearAuthCookies();
  redirect(`${SIGN_IN_PATH}?deleted=1`);
}

async function clearAuthCookies() {
  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.includes(AUTH_COOKIE_MARKER)) {
      cookieStore.delete({
        name: cookie.name,
        path: HOME_PATH,
        secure: cookie.name.startsWith(SECURE_COOKIE_PREFIX),
      });
    }
  }
}
