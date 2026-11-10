'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Paperclip, Upload } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { MAX_IMAGE_BYTES, MAX_IMAGE_MEGABYTES } from '@/lib/files';
import { uploadRequestPhotoAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp';
const INITIAL_STATE: FormState = {};

type PhotoUploadButtonProps = {
  workspaceId: string;
  requestId: string;
  look: 'tile' | 'inline';
};

export function PhotoUploadButton({ workspaceId, requestId, look }: PhotoUploadButtonProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();
  const text = useDictionary().maintenance.photoUpload;
  const [state, formAction, pending] = useActionState(
    uploadRequestPhotoAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.added });
    formRef.current?.reset();
  });

  useEffect(() => {
    if (state.error) {
      showToast({ tone: 'danger', title: text.notAdded, body: state.error });
    }
  }, [state, showToast, text.notAdded]);

  function upload(file: File | undefined) {
    if (!file) {
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showToast({
        tone: 'danger',
        title: text.notAdded,
        body: text.tooBig(MAX_IMAGE_MEGABYTES),
      });
      formRef.current?.reset();
      return;
    }
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={formAction} className={look === 'tile' ? 'contents' : undefined}>
      <input
        ref={inputRef}
        type="file"
        name="photo"
        accept={ACCEPTED_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => upload(event.target.files?.[0])}
      />
      {look === 'tile' ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => inputRef.current?.click()}
          className="flex aspect-[4/3] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong text-sm text-text-2 hover:bg-surface-2 disabled:cursor-wait"
        >
          {pending ? (
            <Spinner />
          ) : (
            <Upload size={16} strokeWidth={1.75} aria-hidden className="text-text-3" />
          )}
          {text.addPhotos}
        </button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          icon={Paperclip}
          loading={pending}
          onClick={() => inputRef.current?.click()}
        >
          {text.attach}
        </Button>
      )}
    </form>
  );
}
