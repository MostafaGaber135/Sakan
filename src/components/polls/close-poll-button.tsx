'use client';

import { useActionState, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { closePollAction } from '@/server/actions/poll';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

type ClosePollButtonProps = {
  workspaceId: string;
  pollId: string;
  summary: string;
};

export function ClosePollButton({ workspaceId, pollId, summary }: ClosePollButtonProps) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const text = useDictionary().community.polls.close;
  const [state, formAction, pending] = useActionState(
    () => closePollAction(workspaceId, pollId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    setOpen(false);
    showToast({ tone: 'success', title: text.done, body: text.doneBody });
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>{text.button}</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={text.title}
        body={summary}
        confirmLabel={text.confirm}
        pending={pending}
        error={state.error}
        formAction={formAction}
      />
    </>
  );
}
