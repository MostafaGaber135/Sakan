'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/session';
import { markAllNotificationsRead, markNotificationRead } from '@/server/services/notification';
import { notificationHref } from '@/lib/notifications';
import { NOTIFICATIONS_PATH } from '@/lib/paths';

export async function openNotificationAction(notificationId: string) {
  const user = await requireUser();

  const notification = await markNotificationRead(user.id, notificationId);
  revalidatePath('/', 'layout');
  redirect(notification ? notificationHref(notification) : NOTIFICATIONS_PATH);
}

export async function markAllNotificationsReadAction() {
  const user = await requireUser();

  await markAllNotificationsRead(user.id);
  revalidatePath('/', 'layout');
}
