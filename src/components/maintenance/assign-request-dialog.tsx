'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { FormState } from '@/lib/form-state';
import { assignAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { ASSIGN_DIALOG, ASSIGN_REQUEST_PARAM } from '@/lib/dialogs';

const INITIAL_STATE: FormState = {};
const LINKED_PARAMS = [ASSIGN_REQUEST_PARAM];

type Assignee = { id: string; name: string };

type AssignFormProps = {
  workspaceId: string;
  requestId: string;
  assignees: Assignee[];
  onDone: () => void;
};

function AssignForm({ workspaceId, requestId, assignees, onDone }: AssignFormProps) {
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    assignAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: 'Request assigned' });
    onDone();
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Assign to" error={state.fieldErrors?.assigneeId?.[0]}>
        <Select name="assigneeId" defaultValue={assignees[0]?.id} required>
          {assignees.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
      </Field>
      {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          Assign
        </Button>
      </div>
    </form>
  );
}

type AssignRequestDialogProps = {
  workspaceId: string;
  assignees: Assignee[];
  requestTitles: Record<string, string>;
};

export function AssignRequestDialog({
  workspaceId,
  assignees,
  requestTitles,
}: AssignRequestDialogProps) {
  const { open, close } = useUrlDialog(ASSIGN_DIALOG, LINKED_PARAMS);
  const requestId = useSearchParams().get(ASSIGN_REQUEST_PARAM) ?? '';
  const title = requestTitles[requestId];
  const showing = open && Boolean(title);

  return (
    <Modal open={showing} onClose={close} title="Assign request" description={title}>
      {showing && (
        <AssignForm
          key={requestId}
          workspaceId={workspaceId}
          requestId={requestId}
          assignees={assignees}
          onDone={close}
        />
      )}
    </Modal>
  );
}
