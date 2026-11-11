'use client';

import { useActionState, useEffect, useRef, type KeyboardEvent } from 'react';
import { Check, Pencil, Reply, SendHorizontal, X } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import type { ThreadMessage } from '@/lib/chat-thread';
import { MESSAGE_MAX_LENGTH } from '@/lib/chat';
import { COMPOSER_EMOJIS, insertAtCursor } from '@/lib/reactions';
import { editMessageAction, sendMessageAction } from '@/server/actions/chat';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useActionSuccess } from '@/components/ui/use-action-success';

export type ComposerMode =
  { type: 'reply'; message: ThreadMessage } | { type: 'edit'; message: ThreadMessage } | null;

type ChatComposerProps = {
  workspaceId: string;
  chatId: string;
  mode: ComposerMode;
  onCancelMode: () => void;
  /** Shows the message in the thread straight away, before the server confirms it. */
  onSending: (body: string, replyTo: ThreadMessage | null) => void;
};

const INITIAL_STATE: FormState = {};

function ModeBanner({ mode, onCancel }: { mode: NonNullable<ComposerMode>; onCancel: () => void }) {
  const text = useDictionary().chat.composerModes;
  const Icon = mode.type === 'edit' ? Pencil : Reply;
  const title = mode.type === 'edit' ? text.editing : text.replyingTo(mode.message.authorName);
  return (
    <div className="flex items-center gap-2 rounded-md border-s-4 border-accent bg-surface-2 px-2.5 py-1.5">
      <Icon size={14} strokeWidth={1.75} aria-hidden className="shrink-0 text-accent-text" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-accent-text">{title}</p>
        <p dir="auto" className="truncate text-sm text-text-2">
          {mode.message.body}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label={text.cancel}
        className="grid size-7 place-items-center rounded-full text-text-3 hover:bg-surface hover:text-text"
      >
        <X size={15} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

export function ChatComposer({
  workspaceId,
  chatId,
  mode,
  onCancelMode,
  onSending,
}: ChatComposerProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const modeRef = useRef(mode);
  const dictionary = useDictionary();
  const text = dictionary.chat.composer;

  useEffect(() => {
    modeRef.current = mode;
    const field = bodyRef.current;
    if (!field || !mode) {
      return;
    }
    if (mode.type === 'edit') {
      field.value = mode.message.body;
    }
    field.focus();
  }, [mode]);

  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const current = modeRef.current;
      if (current?.type === 'edit') {
        return editMessageAction(workspaceId, chatId, current.message.id, previous, formData);
      }
      const body = String(formData.get('body') ?? '').trim();
      if (body) {
        onSending(body, current?.type === 'reply' ? current.message : null);
      }
      formRef.current?.reset();
      onCancelMode();
      const result = await sendMessageAction(workspaceId, chatId, previous, formData);
      if (!result.success && bodyRef.current) {
        bodyRef.current.value = body;
      }
      return result;
    },
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.body?.[0] ?? state.error;

  useActionSuccess(state, () => {
    if (modeRef.current?.type === 'edit') {
      formRef.current?.reset();
      onCancelMode();
    }
    bodyRef.current?.focus();
  });

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape' && modeRef.current) {
      event.preventDefault();
      formRef.current?.reset();
      onCancelMode();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  function addEmoji(emoji: string) {
    const field = bodyRef.current;
    if (!field) {
      return;
    }
    const next = insertAtCursor(field.value, field.selectionStart, field.selectionEnd, emoji);
    field.value = next.text;
    field.focus();
    field.setSelectionRange(next.caret, next.caret);
  }

  function cancelMode() {
    formRef.current?.reset();
    onCancelMode();
  }

  const editing = mode?.type === 'edit';

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-1.5 border-t border-border px-3 py-2"
    >
      {mode && <ModeBanner mode={mode} onCancel={cancelMode} />}
      {mode?.type === 'reply' && <input type="hidden" name="replyToId" value={mode.message.id} />}
      <div className="flex items-end gap-2">
        <EmojiPicker
          emojis={COMPOSER_EMOJIS}
          side="above"
          label={dictionary.comments.addEmoji}
          onPick={addEmoji}
        />
        <label htmlFor="chat-message" className="sr-only">
          {text.label}
        </label>
        <Textarea
          id="chat-message"
          ref={bodyRef}
          name="body"
          dir="auto"
          rows={1}
          required
          autoComplete="off"
          maxLength={MESSAGE_MAX_LENGTH}
          placeholder={text.placeholder}
          aria-describedby="chat-message-hint"
          invalid={Boolean(error)}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-10! flex-1 resize-none!"
        />
        <Button
          type="submit"
          variant="primary"
          icon={editing ? Check : SendHorizontal}
          iconOnly
          loading={pending && editing}
          aria-label={editing ? dictionary.chat.composerModes.save : text.send}
          className={editing ? undefined : 'icon-flip'}
        />
      </div>
      <p id="chat-message-hint" className="hidden text-xs text-text-3 md:block">
        {text.hint}
      </p>
      {error && (
        <FieldError>
          <Message text={error} />
        </FieldError>
      )}
    </form>
  );
}
