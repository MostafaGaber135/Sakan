'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useRef } from 'react';
import type { FormState } from '@/lib/form-state';
import { commentAction } from '@/server/actions/maintenance';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { useDictionary } from '@/components/i18n/locale-provider';
import { COMPOSER_EMOJIS, insertAtCursor } from '@/lib/reactions';
import { PhotoUploadButton } from './photo-upload-button';

const FORM_ID = 'request-comment-form';
const INITIAL_STATE: FormState = {};

type CommentFormProps = {
  workspaceId: string;
  requestId: string;
  viewer: { name: string; avatarUrl: string | null };
};

export function CommentForm({ workspaceId, requestId, viewer }: CommentFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const dictionary = useDictionary();
  const [state, formAction, pending] = useActionState(
    commentAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.body?.[0] ?? state.error;

  useActionSuccess(state, () => formRef.current?.reset());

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
    <div className="grid grid-cols-[32px_1fr] gap-3">
      <Avatar name={viewer.name} src={viewer.avatarUrl} />
      <div className="flex min-w-0 flex-col gap-2">
        <form id={FORM_ID} ref={formRef} action={formAction}>
          <label htmlFor="request-comment" className="sr-only">
            {dictionary.maintenance.commentForm.label}
          </label>
          <Textarea
            id="request-comment"
            ref={bodyRef}
            name="body"
            placeholder={dictionary.maintenance.commentForm.placeholder}
            maxLength={2000}
            invalid={Boolean(error)}
            className="min-h-20"
          />
        </form>
        {error && (
          <FieldError>
            <Message text={error} />
          </FieldError>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <EmojiPicker
              emojis={COMPOSER_EMOJIS}
              side="above"
              label={dictionary.comments.addEmoji}
              onPick={addEmoji}
            />
            <PhotoUploadButton workspaceId={workspaceId} requestId={requestId} look="inline" />
          </div>
          <Button type="submit" form={FORM_ID} size="sm" loading={pending}>
            {dictionary.maintenance.commentForm.submit}
          </Button>
        </div>
      </div>
    </div>
  );
}
