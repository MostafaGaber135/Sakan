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
import { useDictionary } from '@/components/i18n/locale-provider';
import { AddressField } from './address-field';

const INITIAL_STATE: WorkspaceFormState = {};

// A refused form comes back with what was sent, so a picked spot survives the retry.
function pointFrom(values: WorkspaceFormState['values']) {
  const latitude = Number(values?.latitude);
  const longitude = Number(values?.longitude);
  return values?.latitude && values.longitude ? { latitude, longitude } : null;
}

export function CreateWorkspaceDialog() {
  const { open, close } = useUrlDialog(CREATE_WORKSPACE_DIALOG);
  const [state, formAction, pending] = useActionState(createWorkspaceAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(createWorkspaceSchema);
  const dictionary = useDictionary();
  const text = dictionary.workspaces.createDialog;

  return (
    <Modal open={open} onClose={close} title={text.title} description={text.description}>
      <form action={formAction} {...formProps} className="flex flex-col gap-4">
        <Field
          label={text.name}
          helper={text.nameHelper}
          error={errorFor('name', state.fieldErrors)}
        >
          <Input
            name="name"
            defaultValue={state.values?.name}
            placeholder={text.namePlaceholder}
            required
          />
        </Field>
        <AddressField
          defaultValue={state.values?.address}
          defaultPoint={pointFrom(state.values)}
          error={errorFor('address', state.fieldErrors)}
        />
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close}>
            {dictionary.common.cancel}
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            {text.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
