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
import { RATE_LIMITS } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  nameSchema,
} from '@/lib/validators/profile';
import {
  deleteAccount,
  removeAvatar,
  revokeUserSession,
  setAvatar,
  updateName,
} from '@/server/services/profile';

async function readAvatar(formData: FormData) {
  const file = formData.get('avatar');
  if (!(file instanceof File)) {
    return new Uint8Array();
  }
  return new Uint8Array(await file.arrayBuffer());
}

export async function updateNameAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const input = parseFormData(nameSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  await updateName(user.id, input.value.name);

  revalidatePath(HOME_PATH, 'layout');
  return { success: true, message: 'Name saved.' };
}

export async function uploadAvatarAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const limited = await checkRateLimits([
    { key: `upload:user:${user.id}`, rule: RATE_LIMITS.upload },
  ]);
  if (limited) {
    return { error: limited };
  }

  const bytes = await readAvatar(formData);
  const result = await tryDomainOperation(() => setAvatar(user.id, bytes));
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(HOME_PATH, 'layout');
  return { success: true, message: 'Photo updated.' };
}

export async function removeAvatarAction(): Promise<FormState> {
  const user = await requireUser();

  await removeAvatar(user.id);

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

  const limited = await checkRateLimits([
    { key: `password-check:user:${user.id}`, rule: RATE_LIMITS.passwordCheck },
  ]);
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

  const limited = await checkRateLimits([
    { key: `change-email:user:${user.id}`, rule: RATE_LIMITS.changeEmail },
  ]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.changeEmail({
      body: { newEmail: input.value.newEmail.toLowerCase(), callbackURL: PROFILE_PATH },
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
    message: 'Check your inbox. The change happens after you confirm it by email.',
  };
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

  const limited = await checkRateLimits([
    { key: `password-check:user:${user.id}`, rule: RATE_LIMITS.passwordCheck },
  ]);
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

  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name.includes('better-auth.')) {
      cookieStore.delete({
        name: cookie.name,
        path: '/',
        secure: cookie.name.startsWith('__Secure-'),
      });
    }
  }

  redirect(`${SIGN_IN_PATH}?deleted=1`);
}
