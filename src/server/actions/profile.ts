'use server';

import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { APIError } from 'better-auth/api';
import { z } from 'zod';
import { auth } from '@/server/auth/auth';
import { getSession, requireUser } from '@/server/auth/session';
import type { FormState } from '@/lib/form-state';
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
  ProfileError,
  removeAvatar,
  revokeUserSession,
  setAvatar,
  updateName,
} from '@/server/services/profile';

const PROFILE_PATH = '/profile';

async function readAvatar(formData: FormData) {
  const file = formData.get('avatar');
  if (!(file instanceof File)) {
    return new Uint8Array();
  }
  return new Uint8Array(await file.arrayBuffer());
}

function profileError(error: unknown): FormState {
  if (error instanceof ProfileError) {
    return { error: error.message };
  }
  throw error;
}

export async function updateNameAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const parsed = nameSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  await updateName(user.id, parsed.data.name);

  revalidatePath('/', 'layout');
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

  try {
    await setAvatar(user.id, await readAvatar(formData));
  } catch (error) {
    return profileError(error);
  }

  revalidatePath('/', 'layout');
  return { success: true, message: 'Photo updated.' };
}

export async function removeAvatarAction(): Promise<FormState> {
  const user = await requireUser();

  await removeAvatar(user.id);

  revalidatePath('/', 'layout');
  return { success: true };
}

export async function changePasswordAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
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
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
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

  const parsed = changeEmailSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const limited = await checkRateLimits([
    { key: `change-email:user:${user.id}`, rule: RATE_LIMITS.changeEmail },
  ]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.changeEmail({
      body: { newEmail: parsed.data.newEmail.toLowerCase(), callbackURL: PROFILE_PATH },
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
    redirect('/sign-in');
  }
  if (session.session.id === sessionId) {
    return { error: 'Use Sign out to end the session on this device.' };
  }

  try {
    await revokeUserSession(session.user.id, sessionId);
  } catch (error) {
    return profileError(error);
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

  const parsed = deleteAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const limited = await checkRateLimits([
    { key: `password-check:user:${user.id}`, rule: RATE_LIMITS.passwordCheck },
  ]);
  if (limited) {
    return { error: limited };
  }

  try {
    await auth.api.verifyPassword({
      body: { password: parsed.data.password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError) {
      return { error: 'Your password is not correct.' };
    }
    throw error;
  }

  try {
    await deleteAccount(user.id);
  } catch (error) {
    return profileError(error);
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

  redirect('/sign-in?deleted=1');
}
