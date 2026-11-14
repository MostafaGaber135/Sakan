'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ThreadMessage } from '@/lib/chat-thread';
import type { ReceiptStatus } from '@/lib/chat-receipts';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { MessageBubble, revealMessage, SystemRow } from './message-bubble';
import type { MessageHandlers } from './message-menu';

/** How close to the bottom still counts as reading the latest messages. */
const FOLLOW_THRESHOLD_PX = 120;
/** The last few messages open their menu upwards so it stays inside the thread. */
const MENU_FLIP_COUNT = 4;
const MESSAGE_HASH_PREFIX = '#message-';

/**
 * Keeps the newest message in view while the reader is at the bottom, and keeps the reader's
 * place when older messages are added above.
 */
function useScrollAnchor(firstId: string | undefined, lastId: string | undefined) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const previous = useRef({ firstId, lastId, height: 0 });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const before = previous.current;
    if (before.height > 0 && before.firstId && firstId !== before.firstId) {
      scroller.scrollTop += scroller.scrollHeight - before.height;
    } else if (following.current) {
      scroller.scrollTop = scroller.scrollHeight;
    }
    previous.current = { firstId, lastId, height: scroller.scrollHeight };
  }, [firstId, lastId]);

  function onScroll() {
    const scroller = scrollerRef.current;
    if (scroller) {
      const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      following.current = distance < FOLLOW_THRESHOLD_PX;
    }
  }

  // Opening a link to a message (from "Starred messages") scrolls to it instead of the bottom.
  useEffect(() => {
    const { hash } = window.location;
    if (hash.startsWith(MESSAGE_HASH_PREFIX)) {
      following.current = !revealMessage(hash.slice(MESSAGE_HASH_PREFIX.length));
    }
  }, []);

  return { scrollerRef, onScroll };
}

type MessageThreadProps = {
  messages: ThreadMessage[];
  showAuthors: boolean;
  handlers: MessageHandlers;
  hasOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  receiptOf: (message: ThreadMessage) => ReceiptStatus | null;
};

export function MessageThread({
  messages,
  showAuthors,
  handlers,
  hasOlder,
  loadingOlder,
  onLoadOlder,
  receiptOf,
}: MessageThreadProps) {
  const text = useDictionary().chat;
  const { scrollerRef, onScroll } = useScrollAnchor(messages[0]?.id, messages.at(-1)?.id);
  const flipFrom = messages.length - MENU_FLIP_COUNT;

  return (
    <div
      ref={scrollerRef}
      onScroll={onScroll}
      className="flex-1 overflow-y-auto px-4 py-3"
      role="log"
      aria-live="polite"
    >
      {hasOlder && (
        <div className="mb-2 flex justify-center">
          <Button size="sm" variant="ghost" loading={loadingOlder} onClick={onLoadOlder}>
            {text.olderMessages}
          </Button>
        </div>
      )}
      {messages.length === 0 ? (
        <p className="grid h-full place-items-center text-sm text-text-3">{text.emptyThread}</p>
      ) : (
        <ol className="flex flex-col">
          {messages.map((message, index) =>
            message.kind === 'SYSTEM' ? (
              <SystemRow key={message.id} message={message} />
            ) : (
              <MessageBubble
                key={message.id}
                message={message}
                showAuthor={showAuthors}
                handlers={handlers}
                openMenuUp={index >= flipFrom && index > 2}
                receipt={receiptOf(message)}
              />
            ),
          )}
        </ol>
      )}
    </div>
  );
}
