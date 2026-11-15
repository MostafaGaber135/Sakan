'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useRef } from 'react';
import type { FormState } from '@/lib/form-state';
import { createBuildingAction } from '@/server/actions/building';
import { createUnitAction, updateUnitAction } from '@/server/actions/unit';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, InputGroup, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { ADD_BUILDING_DIALOG, ADD_UNIT_DIALOG, EDIT_UNIT_DIALOG } from '@/lib/dialogs';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { createBuildingSchema } from '@/lib/validators/building';
import { unitSchema } from '@/lib/validators/unit';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

function DialogFooter({
  onCancel,
  pending,
  submitLabel,
}: {
  onCancel: () => void;
  pending: boolean;
  submitLabel: string;
}) {
  const dictionary = useDictionary();
  return (
    <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
      <Button variant="ghost" onClick={onCancel}>
        {dictionary.common.cancel}
      </Button>
      <Button type="submit" variant="primary" loading={pending}>
        {submitLabel}
      </Button>
    </div>
  );
}

export function AddBuildingDialog({ workspaceId }: { workspaceId: string }) {
  const { open, close } = useUrlDialog(ADD_BUILDING_DIALOG);
  const formRef = useRef<HTMLFormElement>(null);
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    createBuildingAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const { formProps, errorFor, formError, reset } = useFormValidation(
    createBuildingSchema,
    formAction,
  );
  const closeFresh = () => {
    formRef.current?.reset();
    reset();
    close();
  };
  const text = useDictionary().units.dialogs;

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.buildingAdded });
    formRef.current?.reset();
    close();
  });

  return (
    <Modal
      open={open}
      onClose={closeFresh}
      title={text.addBuildingTitle}
      description={text.addBuildingBody}
    >
      <form ref={formRef} action={formAction} {...formProps} className="flex flex-col gap-4">
        <Field
          label={text.name}
          error={errorFor('name', state.fieldErrors) ?? formError(state.error)}
        >
          <Input name="name" placeholder={text.buildingPlaceholder} required />
        </Field>
        <DialogFooter onCancel={closeFresh} pending={pending} submitLabel={text.addBuildingTitle} />
      </form>
    </Modal>
  );
}

type UnitValues = {
  buildingId: string;
  number: string;
  floor: number;
  areaSqm: number;
  occupants: number;
};

type UnitDialogProps = {
  workspaceId: string;
  buildings: { id: string; name: string }[];
  unit?: UnitValues & { id: string };
};

export function UnitDialog({ workspaceId, buildings, unit }: UnitDialogProps) {
  const editing = unit !== undefined;
  const { open, close } = useUrlDialog(editing ? EDIT_UNIT_DIALOG : ADD_UNIT_DIALOG);
  const formRef = useRef<HTMLFormElement>(null);
  const showToast = useToast();
  const action = editing
    ? updateUnitAction.bind(null, workspaceId, unit.id)
    : createUnitAction.bind(null, workspaceId);
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);
  const { formProps, errorFor, formError, reset } = useFormValidation(unitSchema, formAction);
  // Closing without saving puts the fields back to the unit as saved, without old errors.
  const closeFresh = () => {
    formRef.current?.reset();
    reset();
    close();
  };
  const errors = state.fieldErrors;
  const text = useDictionary().units.dialogs;

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: editing ? text.unitSaved(unit.number) : text.unitAdded });
    if (!editing) {
      formRef.current?.reset();
    }
    close();
  });

  return (
    <Modal
      open={open}
      onClose={closeFresh}
      title={editing ? text.editUnitTitle(unit.number) : text.addUnitTitle}
    >
      <form ref={formRef} action={formAction} {...formProps} className="flex flex-col gap-4">
        <Field label={text.building} error={errorFor('buildingId', errors)}>
          <Select name="buildingId" defaultValue={unit?.buildingId ?? buildings[0]?.id}>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label={text.unitNumber} error={errorFor('number', errors)}>
            <Input
              name="number"
              defaultValue={unit?.number}
              placeholder={text.unitPlaceholder}
              required
            />
          </Field>
          <Field label={text.floor} error={errorFor('floor', errors)}>
            <Input
              name="floor"
              type="number"
              inputMode="numeric"
              defaultValue={unit?.floor ?? 1}
              required
            />
          </Field>
          <Field label={text.area} helper={text.areaHelper} error={errorFor('areaSqm', errors)}>
            <InputGroup
              name="areaSqm"
              type="number"
              inputMode="numeric"
              defaultValue={unit?.areaSqm}
              suffix="m²"
              required
            />
          </Field>
          <Field
            label={text.occupants}
            helper={text.occupantsHelper}
            error={errorFor('occupants', errors)}
          >
            <Input
              name="occupants"
              type="number"
              inputMode="numeric"
              defaultValue={unit?.occupants ?? 0}
              required
            />
          </Field>
        </div>
        {formError(state.error) && (
          <p className="text-sm text-danger-text">
            <Message text={formError(state.error) ?? ''} />
          </p>
        )}
        <DialogFooter
          onCancel={closeFresh}
          pending={pending}
          submitLabel={editing ? text.saveUnit : text.addUnitTitle}
        />
      </form>
    </Modal>
  );
}
