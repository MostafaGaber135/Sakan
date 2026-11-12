'use client';

import { useOptimistic, useState, useTransition } from 'react';
import type { ThreadMessage, ThreadPage } from '@/lib/chat-thread';
import { loadOlderMessagesAction } from '@/server/actions/chat';
import { receiptStatus, type ReceiptPerson } from '@/lib/chat-receipts';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ChatComposer, type ComposerMode } from './chat-composer';
import { DeleteMessageDialog } from './delete-message-dialog';
import { ForwardDialog } from './forward-dialog';
import { MessageInfoDialog } from './message-info-dialog';
import { MessageThread } from './message-thread';
import type { MessageHandlers } from './message-menu';
import { useMessageActions } from './use-message-actions';

type ChatConversationProps = {
  workspaceId: string;
  chatId: string;
  page: ThreadPage;
  showAuthors: boolean;
  /** Everyone else in the chat, for read ticks and "read by". */
  others: ReceiptPerson[];
  /** Ticks show in direct chats and groups; the building chat has "read by" only. */
  showTicks: boolean;
};

/** Older pages the reader loaded, kept while the latest page refreshes underneath. */
function useOlderMessages(workspaceId: string, chatId: string, page: ThreadPage) {
  const [older, setOlder] = useState<ThreadPage>({ messages: [], hasOlder: page.hasOlder });
  const [loading, startLoading] = useTransition();
  const latestIds = new Set(page.messages.map((message) => message.id));
  const messages = [
    ...older.messages.filter((message) => !latestIds.has(message.id)),
    ...page.messages,
  ];

  function loadOlder() {
    const first = messages[0];
    if (!first) {
      return;
    }
    startLoading(async () => {
      const previous = await loadOlderMessagesAction(workspaceId, chatId, {
        id: first.id,
        createdAt: first.createdAt,
      });
      setOlder((current) => ({
        messages: [...previous.messages, ...current.messages],
        hasOlder: previous.hasOlder,
      }));
    });
  }

  const hasOlder = older.messages.length > 0 ? older.hasOlder : page.hasOlder;
  return { messages, hasOlder, loading, loadOlder };
}

function sendingMessage(
  current: ThreadMessage[],
  body: string,
  replyTo: ThreadMessage | null,
  you: string,
): ThreadMessage {
  return {
    id: `sending-${current.length}`,
    kind: 'TEXT',
    mine: true,
    authorId: '',
    authorName: you,
    avatarUrl: null,
    body,
    createdAt: new Date().toISOString(),
    time: '',
    startsBlock: !current.at(-1)?.mine,
    edited: false,
    deleted: false,
    forwarded: false,
    starred: false,
    replyTo: replyTo
      ? { id: replyTo.id, authorName: replyTo.authorName, text: replyTo.body, deleted: false }
      : null,
    media: null,
    location: null,
    reactions: [],
    systemText: null,
    sending: true,
  };
}

export function ChatConversation({
  workspaceId,
  chatId,
  page,
  showAuthors,
  others,
  showTicks,
}: ChatConversationProps) {
  const text = useDictionary().chat;
  const older = useOlderMessages(workspaceId, chatId, page);
  const actions = useMessageActions(workspaceId, chatId);
  const [mode, setMode] = useState<ComposerMode>(null);
  const [deleting, setDeleting] = useState<ThreadMessage | null>(null);
  const [forwarding, setForwarding] = useState<ThreadMessage | null>(null);
  const [inspecting, setInspecting] = useState<ThreadMessage | null>(null);
  const [shown, addSending] = useOptimistic(
    older.messages,
    (current: ThreadMessage[], sent: { body: string; replyTo: ThreadMessage | null }) => [
      ...current,
      sendingMessage(current, sent.body, sent.replyTo, text.you),
    ],
  );

  const handlers: MessageHandlers = {
    onReply: (message) => setMode({ type: 'reply', message }),
    onEdit: (message) => setMode({ type: 'edit', message }),
    onDelete: setDeleting,
    onForward: setForwarding,
    onReact: (message, emoji) => actions.react(message.id, emoji),
    onToggleStar: (message) => actions.toggleStar(message.id),
    onInfo: showAuthors ? setInspecting : undefined,
  };

  function receiptOf(message: ThreadMessage) {
    const own = message.mine && !message.sending && !message.deleted && message.kind !== 'SYSTEM';
    return showTicks && own ? receiptStatus(new Date(message.createdAt), others) : null;
  }

  return (
    <>
      <MessageThread
        messages={shown}
        showAuthors={showAuthors}
        handlers={handlers}
        hasOlder={older.hasOlder}
        loadingOlder={older.loading}
        onLoadOlder={older.loadOlder}
        receiptOf={receiptOf}
      />
      <ChatComposer
        workspaceId={workspaceId}
        chatId={chatId}
        mode={mode}
        onCancelMode={() => setMode(null)}
        onSending={(body, replyTo) => addSending({ body, replyTo })}
      />
      <DeleteMessageDialog
        message={deleting}
        pending={actions.pending}
        onClose={() => setDeleting(null)}
        onDelete={(message, scope) => actions.remove(message.id, scope, () => setDeleting(null))}
      />
      <MessageInfoDialog message={inspecting} others={others} onClose={() => setInspecting(null)} />
      <ForwardDialog
        key={forwarding?.id ?? 'none'}
        message={forwarding}
        pending={actions.pending}
        onClose={() => setForwarding(null)}
        onForward={(message, chatIds) =>
          actions.forward(message.id, chatIds, () => setForwarding(null))
        }
      />
    </>
  );
}
