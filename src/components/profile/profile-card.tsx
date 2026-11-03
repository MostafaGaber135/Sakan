'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { Upload } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { MAX_IMAGE_BYTES, MAX_IMAGE_MEGABYTES } from '@/lib/files';
import { cropToSquare } from '@/lib/square-image';
import { removeAvatarAction, updateNameAction, uploadAvatarAction } from '@/server/actions/profile';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardFooter, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { nameSchema } from '@/lib/validators/profile';

const INITIAL_STATE: FormState = {};
const NAME_FORM_ID = 'profile-name-form';

function PhotoControls({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const showToast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [removing, startRemoving] = useTransition();
  const [state, formAction, uploading] = useActionState(uploadAvatarAction, INITIAL_STATE);

  useActionSuccess(state, () => showToast({ tone: 'success', title: 'Photo updated' }));
  useEffect(() => {
    if (state.error) {
      showToast({ tone: 'danger', title: 'Photo not changed', body: state.error });
    }
  }, [state, showToast]);

  async function upload(file: File | undefined) {
    if (!file || !inputRef.current) {
      return;
    }
    const square = await cropToSquare(file).catch(() => file);
    const files = new DataTransfer();
    files.items.add(square);
    inputRef.current.files = files.files;
    if (square.size > MAX_IMAGE_BYTES) {
      showToast({
        tone: 'danger',
        title: 'Photo not changed',
        body: `The image must be ${MAX_IMAGE_MEGABYTES} MB or smaller.`,
      });
      formRef.current?.reset();
      return;
    }
    formRef.current?.requestSubmit();
  }

  function remove() {
    startRemoving(async () => {
      await removeAvatarAction();
      showToast({ tone: 'success', title: 'Photo removed' });
    });
  }

  return (
    <div className="flex items-center gap-5">
      <Avatar name={name} src={photoUrl} size="xl" />
      <div className="flex flex-col gap-2">
        <form ref={formRef} action={formAction} className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            name="avatar"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(event) => upload(event.target.files?.[0])}
          />
          <Button
            size="sm"
            icon={Upload}
            loading={uploading}
            onClick={() => inputRef.current?.click()}
          >
            Change photo
          </Button>
          {photoUrl && (
            <Button
              variant="ghost"
              size="sm"
              loading={removing}
              onClick={remove}
              className="text-danger-text"
            >
              Remove
            </Button>
          )}
        </form>
        <p className="text-xs text-text-3">
          JPG, PNG or WebP, square works best, up to {MAX_IMAGE_MEGABYTES} MB.
        </p>
        <p className="flex items-center gap-2 text-xs text-text-3">
          Without a photo, people see <Avatar name={name} size="sm" />
        </p>
      </div>
    </div>
  );
}

export function ProfileCard({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const showToast = useToast();
  const [draft, setDraft] = useState(name);
  const [state, formAction, pending] = useActionState(updateNameAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(nameSchema);

  useActionSuccess(state, () => showToast({ tone: 'success', title: 'Name saved' }));

  return (
    <Card id="profile" aria-labelledby="profile-heading" className="scroll-mt-20">
      <CardHeader title={<span id="profile-heading">Profile</span>} />
      <div className="flex flex-col gap-6 p-5">
        <PhotoControls name={name} photoUrl={photoUrl} />
        <form id={NAME_FORM_ID} action={formAction} {...formProps} className="max-w-105">
          <Field
            label="Full name"
            helper="Shown on payments, comments and the activity log."
            error={errorFor('name', state.fieldErrors)}
          >
            <Input
              name="name"
              value={draft}
              autoComplete="name"
              maxLength={80}
              onChange={(event) => setDraft(event.target.value)}
              required
            />
          </Field>
        </form>
      </div>
      <CardFooter className="justify-end">
        <Button
          type="submit"
          form={NAME_FORM_ID}
          size="sm"
          loading={pending}
          disabled={draft.trim() === name}
        >
          Save
        </Button>
      </CardFooter>
    </Card>
  );
}
