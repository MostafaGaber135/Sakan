'use client';

import { useOptimistic } from 'react';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ChatComposer } from './chat-composer';
import { MessageThread, type ThreadMessage } from './message-thread';

type ChatConversationProps = {
  workspaceId: string;
  chatId: string;
  messages: ThreadMessage[];
  showAuthors: boolean;
};

export function ChatConversation({
  workspaceId,
  chatId,
  messages,
  showAuthors,
}: ChatConversationProps) {
  const text = useDictionary().chat;
  const [shown, addSending] = useOptimistic(messages, (current: ThreadMessage[], body: string) => [
    ...current,
    {
      id: `sending-${current.length}`,
      mine: true,
      authorName: text.you,
      avatarUrl: null,
      body,
      time: text.composer.sending,
      startsBlock: !current.at(-1)?.mine,
      sending: true,
    },
  ]);

  return (
    <>
      <MessageThread messages={shown} showAuthors={showAuthors} emptyText={text.emptyThread} />
      <ChatComposer workspaceId={workspaceId} chatId={chatId} onSending={addSending} />
    </>
  );
}
