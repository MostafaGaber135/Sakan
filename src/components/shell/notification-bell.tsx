import Link from 'next/link';
import { Bell } from 'lucide-react';
import { NOTIFICATIONS_PATH } from '@/lib/paths';
import { getDictionary } from '@/server/i18n';

const MAX_SHOWN_COUNT = 9;

export async function NotificationBell({ unread }: { unread: number }) {
  const dictionary = await getDictionary();
  const label = dictionary.notifications.bell(unread);

  return (
    <Link
      href={NOTIFICATIONS_PATH}
      aria-label={label}
      className="relative grid size-9 place-items-center rounded-sm text-text-2 no-underline hover:bg-surface-2 hover:text-text"
    >
      <Bell size={18} strokeWidth={1.75} aria-hidden />
      {unread > 0 && (
        <span
          aria-hidden
          className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-semibold text-on-accent tabular-nums"
        >
          {unread > MAX_SHOWN_COUNT ? `${MAX_SHOWN_COUNT}+` : unread}
        </span>
      )}
    </Link>
  );
}
