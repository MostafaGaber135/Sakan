'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import { Archive, ArrowLeft, BellOff, Pin } from 'lucide-react';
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
  muted: boolean;
  pinned: boolean;
  archived: boolean;
};

function Row({ item, open }: { item: ChatListItem; open: boolean }) {
  const text = useDictionary().chat;
  return (
    <li>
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
            <span className={cx('truncate', item.unread > 0 ? 'font-semibold' : 'font-medium')}>
              {item.title}
            </span>
            {item.time && (
              <span className="ms-auto shrink-0 text-xs text-text-3 tabular-nums">{item.time}</span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <span
              dir="auto"
              className={cx('truncate text-sm', item.unread > 0 ? 'text-text' : 'text-text-3')}
            >
              {item.preview}
            </span>
            <span className="ms-auto flex shrink-0 items-center gap-1.5 text-text-3">
              {item.muted && (
                <BellOff size={14} strokeWidth={1.75} aria-label={text.settings.muted} />
              )}
              {item.pinned && (
                <Pin size={14} strokeWidth={1.75} aria-label={text.settings.pinned} />
              )}
              {item.unread > 0 && (
                <span
                  className={cx(
                    'grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums',
                    item.muted ? 'bg-surface-2 text-text-2' : 'bg-accent text-on-accent',
                  )}
                  aria-label={text.unread(item.unread)}
                >
                  {item.unread}
                </span>
              )}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

/** The chats, with archived ones behind their own entry as on WhatsApp. */
export function ChatList({ items }: { items: ChatListItem[] }) {
  const openChatId = useSelectedLayoutSegment();
  const text = useDictionary().chat;
  const [showArchived, setShowArchived] = useState(false);
  const archived = items.filter((item) => item.archived);
  const shown = showArchived ? archived : items.filter((item) => !item.archived);

  return (
    <>
      {(archived.length > 0 || showArchived) && (
        <button
          type="button"
          onClick={() => setShowArchived((value) => !value)}
          className="flex w-full items-center gap-3 border-b border-border px-4 py-2.5 text-start text-sm text-text-2 hover:bg-surface-2"
        >
          {showArchived ? (
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden className="icon-flip" />
          ) : (
            <Archive size={16} strokeWidth={1.75} aria-hidden />
          )}
          {showArchived ? text.settings.backToChats : text.settings.archived(archived.length)}
        </button>
      )}
      <ul aria-label={text.listLabel} className="flex flex-col">
        {shown.map((item) => (
          <Row key={item.id} item={item} open={item.id === openChatId} />
        ))}
      </ul>
    </>
  );
}
