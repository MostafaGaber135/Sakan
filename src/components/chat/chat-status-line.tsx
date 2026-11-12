'use client';

import { useEffect, useState } from 'react';
import { lastSeenLabel } from '@/lib/chat-receipts';
import { chatChannel, TYPING_EVENT } from '@/lib/realtime-channels';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { useRealtime } from './realtime';

/** How long "is typing" stays up after the last keystroke the others heard about. */
const TYPING_SHOWN_MS = 4000;

type ChatStatusLineProps = {
  chatId: string;
  /** What shows when nothing live is known, such as the member count. */
  fallback: string | null;
  /** The other person in a direct chat. */
  other?: { id: string; lastSeenAt: string | null };
  viewerId: string;
};

function useTypist(chatId: string, viewerId: string) {
  const { listen } = useRealtime();
  const [typist, setTypist] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const stop = listen(chatChannel(chatId), TYPING_EVENT, (data) => {
      const { userId, name } = data as { userId: string; name: string };
      if (userId === viewerId) {
        return;
      }
      setTypist(name);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setTypist(null), TYPING_SHOWN_MS);
    });
    return () => {
      stop();
      window.clearTimeout(timer);
    };
  }, [listen, chatId, viewerId]);

  return typist;
}

export function ChatStatusLine({ chatId, fallback, other, viewerId }: ChatStatusLineProps) {
  const text = useDictionary().chat.presence;
  const locale = useLocale();
  const { onlineIds } = useRealtime();
  const typist = useTypist(chatId, viewerId);

  let line = fallback;
  if (typist) {
    line = other ? text.typing : text.personTyping(typist);
  } else if (other && onlineIds.has(other.id)) {
    line = text.online;
  } else if (other?.lastSeenAt) {
    line = lastSeenLabel(other.lastSeenAt, new Date(), locale, text.lastSeen);
  }

  if (!line) {
    return null;
  }
  return (
    <span className={typist ? 'truncate text-xs text-accent-text' : 'truncate text-xs text-text-3'}>
      {line}
    </span>
  );
}
