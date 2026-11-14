'use client';

import { useTransition } from 'react';
import type { FormState } from '@/lib/form-state';
import {
  deleteMessageAction,
  forwardMessageAction,
  reactToMessageAction,
  toggleStarAction,
  type DeleteScope,
} from '@/server/actions/chat';
import { useToast } from '@/components/ui/toast';

/** Message actions that run in the background and report failures as a toast. */
export function useMessageActions(workspaceId: string, chatId: string) {
  const [pending, startTransition] = useTransition();
  const showToast = useToast();

  function run(action: () => Promise<FormState>, onDone?: () => void) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
        return;
      }
      onDone?.();
    });
  }

  return {
    pending,
    react: (messageId: string, emoji: string | null) =>
      run(() => reactToMessageAction(workspaceId, chatId, messageId, emoji)),
    toggleStar: (messageId: string) => run(() => toggleStarAction(workspaceId, chatId, messageId)),
    remove: (messageId: string, scope: DeleteScope, onDone: () => void) =>
      run(() => deleteMessageAction(workspaceId, chatId, messageId, scope), onDone),
    forward: (messageId: string, targetChatIds: string[], onDone: () => void) =>
      run(() => forwardMessageAction(workspaceId, chatId, messageId, targetChatIds), onDone),
  };
}

export type MessageActions = ReturnType<typeof useMessageActions>;
