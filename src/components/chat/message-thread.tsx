'use client';

import { useEffect, useRef } from 'react';
import { cx } from '@/lib/class-names';
import { Avatar } from '@/components/ui/avatar';

export type ThreadMessage = {
  id: string;
  mine: boolean;
  authorName: string;
  avatarUrl: string | null;
  body: string;
  time: string;
  startsBlock: boolean;
  /** Shown before the server has confirmed it. */
  sending?: boolean;
};

/** How close to the bottom still counts as reading the latest messages. */
const FOLLOW_THRESHOLD_PX = 120;

function useFollowLatest(lastId: string | undefined) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller && following.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
  }, [lastId]);

  function onScroll() {
    const scroller = scrollerRef.current;
    if (scroller) {
      const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      following.current = distance < FOLLOW_THRESHOLD_PX;
    }
  }

  return { scrollerRef, onScroll };
}

function Bubble({ message, showAuthor }: { message: ThreadMessage; showAuthor: boolean }) {
  return (
    <li
      className={cx(
        'flex gap-2',
        message.mine ? 'flex-row-reverse' : 'flex-row',
        message.startsBlock ? 'mt-3' : 'mt-0.5',
      )}
    >
      {!message.mine && (
        <span className="w-6 shrink-0">
          {message.startsBlock && (
            <Avatar name={message.authorName} src={message.avatarUrl} size="sm" />
          )}
        </span>
      )}
      <div className={cx('flex max-w-[80%] flex-col', message.mine ? 'items-end' : 'items-start')}>
        {message.startsBlock && (
          <span className="mb-0.5 px-1 text-xs text-text-3">
            {showAuthor && !message.mine && (
              <span className="font-medium text-text-2">{message.authorName} · </span>
            )}
            {!message.sending && <span className="tabular-nums">{message.time}</span>}
          </span>
        )}
        <p
          dir="auto"
          aria-busy={message.sending || undefined}
          className={cx(
            'rounded-2xl px-3 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap',
            message.mine ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text',
            message.sending && 'opacity-70',
          )}
        >
          {message.body}
        </p>
        {message.sending && <span className="mt-0.5 px-1 text-xs text-text-3">{message.time}</span>}
      </div>
    </li>
  );
}

type MessageThreadProps = { messages: ThreadMessage[]; showAuthors: boolean; emptyText: string };

export function MessageThread({ messages, showAuthors, emptyText }: MessageThreadProps) {
  const { scrollerRef, onScroll } = useFollowLatest(messages.at(-1)?.id);

  return (
    <div
      ref={scrollerRef}
      onScroll={onScroll}
      className="flex-1 overflow-y-auto px-4 py-3"
      role="log"
      aria-live="polite"
    >
      {messages.length === 0 ? (
        <p className="grid h-full place-items-center text-sm text-text-3">{emptyText}</p>
      ) : (
        <ol className="flex flex-col">
          {messages.map((message) => (
            <Bubble key={message.id} message={message} showAuthor={showAuthors} />
          ))}
        </ol>
      )}
    </div>
  );
}
