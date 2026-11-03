'use client';

import { useActionState, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { closePollAction } from '@/server/actions/poll';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

const INITIAL_STATE: FormState = {};

type ClosePollButtonProps = {
  workspaceId: string;
  pollId: string;
  summary: string;
};

export function ClosePollButton({ workspaceId, pollId, summary }: ClosePollButtonProps) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    () => closePollAction(workspaceId, pollId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    setOpen(false);
    showToast({ tone: 'success', title: 'Poll closed', body: 'These are now the final results.' });
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>Close poll early</Button>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Close this poll now?"
        body={summary}
        confirmLabel="Close poll"
        pending={pending}
        error={state.error}
        formAction={formAction}
      />
    </>
  );
}
