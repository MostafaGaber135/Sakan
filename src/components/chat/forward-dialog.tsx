'use client';

import { useState } from 'react';
import { FORWARD_MAX_CHATS } from '@/lib/chat-messages';
import type { ThreadMessage } from '@/lib/chat-thread';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { ChatAvatar } from './chat-avatar';
import { useChatDirectory } from './chat-directory';

type ForwardDialogProps = {
  message: ThreadMessage | null;
  pending: boolean;
  onClose: () => void;
  onForward: (message: ThreadMessage, chatIds: string[]) => void;
};

export function ForwardDialog({ message, pending, onClose, onForward }: ForwardDialogProps) {
  const text = useDictionary().chat.forwardDialog;
  const chats = useChatDirectory();
  const [picked, setPicked] = useState<string[]>([]);

  function toggle(chatId: string) {
    setPicked((current) =>
      current.includes(chatId) ? current.filter((id) => id !== chatId) : [...current, chatId],
    );
  }

  function close() {
    setPicked([]);
    onClose();
  }

  const full = picked.length >= FORWARD_MAX_CHATS;

  return (
    <Modal
      open={message !== null}
      onClose={close}
      title={text.title}
      description={text.description(FORWARD_MAX_CHATS)}
      footer={
        <Button
          variant="primary"
          disabled={picked.length === 0}
          loading={pending}
          onClick={() => message && onForward(message, picked)}
        >
          {text.send}
        </Button>
      }
    >
      <ul className="flex max-h-80 flex-col overflow-y-auto">
        {chats.map((chat) => {
          const checked = picked.includes(chat.id);
          return (
            <li key={chat.id}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2">
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={!checked && full}
                  onChange={() => toggle(chat.id)}
                  className="size-4 accent-accent"
                />
                <ChatAvatar look={chat.avatar} />
                <span className="truncate">{chat.title}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
