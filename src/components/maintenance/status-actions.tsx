'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import type { StatusActionChoice } from '@/lib/maintenance-detail';
import { changeStatusAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

type StatusActionsProps = {
  workspaceId: string;
  requestId: string;
  actions: StatusActionChoice[];
};

const INITIAL_STATE: FormState = {};

function CancelRequestDialog({
  open,
  onClose,
  workspaceId,
  requestId,
}: {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  requestId: string;
}) {
  const showToast = useToast();
  const text = useDictionary().maintenance.cancelDialog;
  const [state, formAction, pending] = useActionState(
    changeStatusAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.done });
    onClose();
  });

  return (
    <Modal open={open} onClose={onClose} title={text.title} description={text.body}>
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="status" value="CANCELLED" />
        <Field label={text.reason} optional>
          <Textarea name="note" placeholder={text.reasonPlaceholder} maxLength={1000} />
        </Field>
        {state.error && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="secondary" onClick={onClose}>
            {text.keep}
          </Button>
          <Button type="submit" variant="destructive" loading={pending}>
            {text.confirm}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function StatusActions({ workspaceId, requestId, actions }: StatusActionsProps) {
  const showToast = useToast();
  const [cancelling, setCancelling] = useState(false);
  const statusUpdated = useDictionary().maintenance.statusUpdated;
  const [state, formAction, pending] = useActionState(
    changeStatusAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );

  useActionSuccess(state, (result) => {
    showToast({ tone: 'success', title: result.message ?? statusUpdated });
  });

  if (actions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col items-stretch gap-2 sm:items-end">
      <form action={formAction} className="flex flex-wrap gap-2">
        {actions.map((action) =>
          action.status === 'CANCELLED' ? (
            <Button
              key={action.status}
              variant={action.variant}
              onClick={() => setCancelling(true)}
            >
              {action.label}
            </Button>
          ) : (
            <Button
              key={action.status}
              type="submit"
              name="status"
              value={action.status}
              variant={action.variant}
              disabled={pending}
              className="grow sm:grow-0"
            >
              {action.label}
            </Button>
          ),
        )}
      </form>
      {state.error && (
        <p className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <CancelRequestDialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        workspaceId={workspaceId}
        requestId={requestId}
      />
    </div>
  );
}
