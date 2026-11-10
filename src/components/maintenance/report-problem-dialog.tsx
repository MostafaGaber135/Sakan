'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import type { MaintenancePriority } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { useDictionary } from '@/components/i18n/locale-provider';
import { createRequestAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Select, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SegmentedChoices } from '@/components/ui/tabs';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { REPORT_DIALOG } from '@/lib/dialogs';

const COMMON_AREA = '';
const MAX_SEGMENTED_UNITS = 2;
const PRIORITIES: MaintenancePriority[] = ['LOW', 'NORMAL', 'URGENT'];
const INITIAL_STATE: FormState = {};

type UnitOption = { id: string; label: string };

type ReportProblemDialogProps = {
  workspaceId: string;
  units: UnitOption[];
  defaultUnitId: string | null;
};

function LocationChoice({ units, defaultValue }: { units: UnitOption[]; defaultValue: string }) {
  const text = useDictionary().maintenance;
  if (units.length <= MAX_SEGMENTED_UNITS) {
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">{text.reportDialog.where}</legend>
        <SegmentedChoices
          name="unitId"
          label={text.reportDialog.where}
          block
          defaultValue={defaultValue}
          options={[
            ...units.map((unit) => ({ value: unit.id, label: unit.label })),
            { value: COMMON_AREA, label: text.commonArea },
          ]}
        />
      </fieldset>
    );
  }
  return (
    <Field label={text.reportDialog.where}>
      <Select name="unitId" defaultValue={defaultValue}>
        <option value={COMMON_AREA}>{text.commonArea}</option>
        {units.map((unit) => (
          <option key={unit.id} value={unit.id}>
            {unit.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function ReportProblemDialog({
  workspaceId,
  units,
  defaultUnitId,
}: ReportProblemDialogProps) {
  const { open, close } = useUrlDialog(REPORT_DIALOG);
  const [state, formAction, pending] = useActionState(
    createRequestAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const dictionary = useDictionary();
  const text = dictionary.maintenance.reportDialog;

  return (
    <Modal open={open} onClose={close} title={text.title}>
      <form action={formAction} className="flex flex-col gap-4">
        <LocationChoice units={units} defaultValue={defaultUnitId ?? COMMON_AREA} />
        <Field label={text.whatsWrong} error={state.fieldErrors?.title?.[0]}>
          <Input name="title" placeholder={text.titlePlaceholder} required />
        </Field>
        <Field label={text.details} error={state.fieldErrors?.description?.[0]}>
          <Textarea
            name="description"
            placeholder={text.detailsPlaceholder}
            className="min-h-[88px]"
            required
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">{text.howUrgent}</legend>
          <SegmentedChoices
            name="priority"
            label={text.howUrgent}
            block
            defaultValue="NORMAL"
            options={PRIORITIES.map((priority) => ({
              value: priority,
              label: dictionary.labels.priorities[priority],
            }))}
          />
          <p className="text-xs text-text-3">{text.urgentHint}</p>
        </fieldset>
        <Field label={text.photo} optional error={state.fieldErrors?.photo?.[0]}>
          <FileUpload name="photo" id="report-photo" compact />
        </Field>
        {state.error && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close} className="hidden sm:inline-flex">
            {dictionary.common.cancel}
          </Button>
          <Button type="submit" variant="primary" loading={pending} className="w-full sm:w-auto">
            {text.submit}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
