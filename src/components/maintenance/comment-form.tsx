'use client';

import { useActionState, useRef } from 'react';
import type { FormState } from '@/lib/form-state';
import { commentAction } from '@/server/actions/maintenance';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useActionSuccess } from '@/components/ui/use-action-success';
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
  const [state, formAction, pending] = useActionState(
    commentAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.body?.[0] ?? state.error;

  useActionSuccess(state, () => formRef.current?.reset());

  return (
    <div className="grid grid-cols-[32px_1fr] gap-3">
      <Avatar name={viewer.name} src={viewer.avatarUrl} />
      <div className="flex min-w-0 flex-col gap-2">
        <form id={FORM_ID} ref={formRef} action={formAction}>
          <label htmlFor="request-comment" className="sr-only">
            Add a comment
          </label>
          <Textarea
            id="request-comment"
            name="body"
            placeholder="Add a comment for the resident and staff…"
            maxLength={2000}
            invalid={Boolean(error)}
            className="min-h-20"
          />
        </form>
        {error && <FieldError>{error}</FieldError>}
        <div className="flex items-center justify-between gap-2">
          <PhotoUploadButton workspaceId={workspaceId} requestId={requestId} look="inline" />
          <Button type="submit" form={FORM_ID} size="sm" loading={pending}>
            Comment
          </Button>
        </div>
      </div>
    </div>
  );
}
