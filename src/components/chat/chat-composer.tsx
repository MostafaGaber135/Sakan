'use client';

import { useActionState, useRef, type KeyboardEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { MESSAGE_MAX_LENGTH } from '@/lib/chat';
import { COMPOSER_EMOJIS, insertAtCursor } from '@/lib/reactions';
import { sendMessageAction } from '@/server/actions/chat';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useActionSuccess } from '@/components/ui/use-action-success';

const INITIAL_STATE: FormState = {};

type ChatComposerProps = {
  workspaceId: string;
  chatId: string;
  /** Shows the message in the thread straight away, before the server confirms it. */
  onSending: (body: string) => void;
};

export function ChatComposer({ workspaceId, chatId, onSending }: ChatComposerProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const dictionary = useDictionary();
  const text = dictionary.chat.composer;
  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const body = String(formData.get('body') ?? '').trim();
      if (body) {
        onSending(body);
      }
      formRef.current?.reset();
      const result = await sendMessageAction(workspaceId, chatId, previous, formData);
      if (!result.success && bodyRef.current) {
        bodyRef.current.value = body;
      }
      return result;
    },
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.body?.[0] ?? state.error;

  useActionSuccess(state, () => bodyRef.current?.focus());

  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    const composing = event.nativeEvent.isComposing;
    if (event.key === 'Enter' && !event.shiftKey && !composing) {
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

  return (
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-1 border-t border-border px-3 py-2"
    >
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
          onKeyDown={sendOnEnter}
          className="max-h-32 min-h-10! flex-1 resize-none!"
        />
        <Button
          type="submit"
          variant="primary"
          icon={SendHorizontal}
          iconOnly
          loading={pending}
          aria-label={text.send}
          className="icon-flip"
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
