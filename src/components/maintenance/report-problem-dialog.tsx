'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import type { MaintenancePriority } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { MAINTENANCE_PRIORITY_LABELS } from '@/lib/labels';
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
  if (units.length <= MAX_SEGMENTED_UNITS) {
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Where is it?</legend>
        <SegmentedChoices
          name="unitId"
          label="Where is it?"
          block
          defaultValue={defaultValue}
          options={[
            ...units.map((unit) => ({ value: unit.id, label: unit.label })),
            { value: COMMON_AREA, label: 'Common area' },
          ]}
        />
      </fieldset>
    );
  }
  return (
    <Field label="Where is it?">
      <Select name="unitId" defaultValue={defaultValue}>
        <option value={COMMON_AREA}>Common area</option>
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

  return (
    <Modal open={open} onClose={close} title="Report a problem">
      <form action={formAction} className="flex flex-col gap-4">
        <LocationChoice units={units} defaultValue={defaultUnitId ?? COMMON_AREA} />
        <Field label="What's wrong?" error={state.fieldErrors?.title?.[0]}>
          <Input name="title" placeholder="Bedroom window won't close" required />
        </Field>
        <Field label="Details" error={state.fieldErrors?.description?.[0]}>
          <Textarea
            name="description"
            placeholder="What happened, and since when?"
            className="min-h-[88px]"
            required
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">How urgent?</legend>
          <SegmentedChoices
            name="priority"
            label="How urgent?"
            block
            defaultValue="NORMAL"
            options={PRIORITIES.map((priority) => ({
              value: priority,
              label: MAINTENANCE_PRIORITY_LABELS[priority],
            }))}
          />
          <p className="text-xs text-text-3">Urgent: water, gas, electricity or someone stuck.</p>
        </fieldset>
        <Field label="Photo" optional error={state.fieldErrors?.photo?.[0]}>
          <FileUpload name="photo" id="report-photo" compact />
        </Field>
        {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close} className="hidden sm:inline-flex">
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending} className="w-full sm:w-auto">
            Send request
          </Button>
        </div>
      </form>
    </Modal>
  );
}
