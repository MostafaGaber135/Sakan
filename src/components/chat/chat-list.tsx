'use client';

import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ChatAvatar, type ChatAvatarLook } from './chat-avatar';

export type ChatListItem = {
  id: string;
  href: string;
  title: string;
  preview: string;
  time: string | null;
  unread: number;
  avatar: ChatAvatarLook;
};

export function ChatList({ items }: { items: ChatListItem[] }) {
  const openChatId = useSelectedLayoutSegment();
  const text = useDictionary().chat;

  return (
    <ul aria-label={text.listLabel} className="flex flex-col">
      {items.map((item) => {
        const open = item.id === openChatId;
        return (
          <li key={item.id}>
            <Link
              href={item.href}
              aria-current={open ? 'page' : undefined}
              className={cx(
                'flex items-center gap-3 border-b border-border px-4 py-3 text-text no-underline last:border-b-0',
                open ? 'bg-accent-subtle' : 'hover:bg-surface-2',
              )}
            >
              <ChatAvatar look={item.avatar} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline gap-2">
                  <span
                    className={cx('truncate', item.unread > 0 ? 'font-semibold' : 'font-medium')}
                  >
                    {item.title}
                  </span>
                  {item.time && (
                    <span className="ms-auto shrink-0 text-xs text-text-3 tabular-nums">
                      {item.time}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-2">
                  <span
                    dir="auto"
                    className={cx(
                      'truncate text-sm',
                      item.unread > 0 ? 'text-text' : 'text-text-3',
                    )}
                  >
                    {item.preview}
                  </span>
                  {item.unread > 0 && (
                    <span
                      className="ms-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-xs font-semibold text-on-accent tabular-nums"
                      aria-label={text.unread(item.unread)}
                    >
                      {item.unread}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
