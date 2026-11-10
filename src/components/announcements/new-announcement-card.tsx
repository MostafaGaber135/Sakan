'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useRef, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { createAnnouncementAction } from '@/server/actions/announcement';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

type NewAnnouncementCardProps = {
  workspaceId: string;
  placeName: string;
  pinnedCount: number;
  maxPinned: number;
  recipientCount: number;
};

export function NewAnnouncementCard({
  workspaceId,
  placeName,
  pinnedCount,
  maxPinned,
  recipientCount,
}: NewAnnouncementCardProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const showToast = useToast();
  const text = useDictionary().community.announcements;
  const [pin, setPin] = useState(false);
  const [state, formAction, pending] = useActionState(
    createAnnouncementAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const pinsFull = pin && pinnedCount >= maxPinned;

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.posted });
    formRef.current?.reset();
    setPin(false);
  });

  return (
    <Card aria-labelledby="new-announcement-heading">
      <CardHeader title={<span id="new-announcement-heading">{text.newTitle}</span>} />
      <form ref={formRef} action={formAction} className="flex flex-col gap-4 p-5">
        <Field label={text.titleLabel} error={state.fieldErrors?.title?.[0]}>
          <Input name="title" placeholder={text.titlePlaceholder} maxLength={120} required />
        </Field>
        <Field
          label={text.message}
          helper={text.messageHelper}
          error={state.fieldErrors?.body?.[0]}
        >
          <Textarea name="body" maxLength={5000} className="min-h-36" required />
        </Field>
        <Checkbox
          name="pinned"
          label={text.pinToDashboard}
          description={text.upTo(maxPinned)}
          checked={pin}
          onChange={(event) => setPin(event.target.checked)}
        />
        {pinsFull && (
          <Alert tone="warning" title={text.pinsFullTitle(maxPinned)} body={text.pinsFullBody} />
        )}
        {state.error && !pinsFull && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              formRef.current?.reset();
              setPin(false);
            }}
          >
            {text.discard}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={pending}
            disabled={pinsFull}
            className="min-w-0"
          >
            <span className="truncate">{text.postTo(placeName)}</span>
          </Button>
        </div>
        <p className="text-xs text-text-3">{text.emailed(recipientCount)}</p>
      </form>
    </Card>
  );
}
