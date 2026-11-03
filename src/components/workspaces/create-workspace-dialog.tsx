'use client';

import { useActionState } from 'react';
import { createWorkspaceAction, type WorkspaceFormState } from '@/server/actions/workspace';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { CREATE_WORKSPACE_DIALOG } from '@/lib/dialogs';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { createWorkspaceSchema } from '@/lib/validators/workspace';

const INITIAL_STATE: WorkspaceFormState = {};

export function CreateWorkspaceDialog() {
  const { open, close } = useUrlDialog(CREATE_WORKSPACE_DIALOG);
  const [state, formAction, pending] = useActionState(createWorkspaceAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(createWorkspaceSchema);

  return (
    <Modal
      open={open}
      onClose={close}
      title="Create workspace"
      description="You'll be its first admin. Add buildings and units next."
    >
      <form action={formAction} {...formProps} className="flex flex-col gap-4">
        <Field
          label="Name"
          helper="Residents see this name in emails and on every screen."
          error={errorFor('name', state.fieldErrors)}
        >
          <Input
            name="name"
            defaultValue={state.values?.name}
            placeholder="Palm Residence, Sheikh Zayed"
            required
          />
        </Field>
        <Field label="Address" optional error={errorFor('address', state.fieldErrors)}>
          <Input
            name="address"
            defaultValue={state.values?.address}
            placeholder="Street, district, city"
          />
        </Field>
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            Create workspace
          </Button>
        </div>
      </form>
    </Modal>
  );
}
