'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import type { FormState } from '@/lib/form-state';
import { assignAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

type AssignFormProps = {
  workspaceId: string;
  requestId: string;
  assignees: { id: string; name: string }[];
  currentAssigneeId: string | null;
};

export function AssignForm({
  workspaceId,
  requestId,
  assignees,
  currentAssigneeId,
}: AssignFormProps) {
  const showToast = useToast();
  const text = useDictionary().maintenance.assign;
  const [state, formAction, pending] = useActionState(
    assignAction.bind(null, workspaceId, requestId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => showToast({ tone: 'success', title: text.done }));

  const error = state.fieldErrors?.assigneeId?.[0] ?? state.error;

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <Select
          name="assigneeId"
          aria-label={text.toStaff}
          defaultValue={currentAssigneeId ?? assignees[0]?.id}
          className="min-w-0 flex-1"
          required
        >
          {assignees.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </Select>
        <Button type="submit" loading={pending}>
          {currentAssigneeId ? text.reassign : text.assign}
        </Button>
      </div>
      {error && (
        <p className="text-sm text-danger-text">
          <Message text={error} />
        </p>
      )}
    </form>
  );
}
