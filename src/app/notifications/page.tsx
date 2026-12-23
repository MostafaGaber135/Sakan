import Link from 'next/link';
import { ArrowLeft, Bell } from 'lucide-react';
import { loadUserShell } from '@/server/shell';
import { requireUser } from '@/server/auth/session';
import { getLocale } from '@/server/i18n';
import { listNotifications } from '@/server/services/notification';
import { getAvatarUrl } from '@/server/services/profile';
import {
  markAllNotificationsReadAction,
  openNotificationAction,
} from '@/server/actions/notification';
import { formatCairoDayMonthTime } from '@/lib/format';
import { HOME_PATH } from '@/lib/paths';
import { cx } from '@/lib/class-names';
import type { Dictionary, Locale } from '@/lib/i18n';
import { describeNotification } from '@/lib/notifications';
import { buttonClasses } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { MobileHeader } from '@/components/shell/mobile-header';
import { Topbar } from '@/components/shell/topbar';

type NotificationRow = Awaited<ReturnType<typeof listNotifications>>[number];

type ItemProps = { notification: NotificationRow; dictionary: Dictionary; locale: Locale };

function NotificationItem({ notification, dictionary, locale }: ItemProps) {
  const unread = !notification.readAt;
  const actor = notification.actor;

  return (
    <li className="border-b border-border last:border-b-0">
      <form action={openNotificationAction.bind(null, notification.id)}>
        <button
          type="submit"
          className={cx(
            'flex w-full items-start gap-3 px-5 py-4 text-start hover:bg-surface-2',
            unread && 'bg-accent-subtle',
          )}
        >
          <Avatar
            name={actor?.name ?? dictionary.common.brand}
            src={actor ? getAvatarUrl(actor) : null}
            size="md"
          />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className={cx('text-base text-text', unread && 'font-medium')}>
              {describeNotification(notification, dictionary)}
            </span>
            <span className="text-xs text-text-3">
              {notification.workspace.name} ·{' '}
              {formatCairoDayMonthTime(notification.createdAt, locale)}
            </span>
          </span>
          {unread && (
            <span className="mt-2 size-2 shrink-0 rounded-full bg-accent">
              <span className="sr-only">{dictionary.common.unread}</span>
            </span>
          )}
        </button>
      </form>
    </li>
  );
}

export default async function NotificationsPage() {
  const user = await requireUser();
  const [shell, notifications, locale] = await Promise.all([
    loadUserShell(),
    listNotifications(user.id),
    getLocale(),
  ]);
  const { dictionary } = shell;
  const text = dictionary.notifications;
  const unread = shell.user.unreadNotifications;

  const markAll = unread > 0 && (
    <form action={markAllNotificationsReadAction}>
      <button type="submit" className={buttonClasses({ variant: 'secondary', size: 'sm' })}>
        {text.markAllRead}
      </button>
    </form>
  );

  return (
    <div className="min-h-dvh bg-bg">
      <Topbar
        user={shell.user}
        start={
          <Link
            href={HOME_PATH}
            className="flex items-center gap-1.5 text-sm text-text-2 no-underline hover:text-text"
          >
            <ArrowLeft size={16} strokeWidth={2} aria-hidden className="icon-flip" />
            {dictionary.common.backToWorkspaces}
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-180 flex-col gap-6 px-4 pt-4 page-bottom md:px-10 md:pt-10">
        <MobileHeader title={text.title} backHref={HOME_PATH} action={markAll || undefined} />
        <div className="hidden md:block">
          <PageHeader
            title={text.title}
            description={unread > 0 ? text.unreadCount(unread) : text.caughtUp}
            actions={markAll || undefined}
          />
        </div>
        <Card>
          {notifications.length === 0 ? (
            <EmptyState icon={Bell} title={text.emptyTitle} body={text.emptyBody} />
          ) : (
            <ul aria-label={text.title}>
              {notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  dictionary={dictionary}
                  locale={locale}
                />
              ))}
            </ul>
          )}
        </Card>
      </main>
    </div>
  );
}
