'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { CalendarDay } from '@/lib/calendar';
import type { FormState } from '@/lib/form-state';
import { createPollAction } from '@/server/actions/poll';
import { Button } from '@/components/ui/button';
import { DateTimePicker } from '@/components/ui/date-pickers';
import { Field, FieldError } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { NEW_POLL_DIALOG } from '@/lib/dialogs';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;
const INITIAL_STATE: FormState = {};
const STARTING_OPTIONS = ['Yes', 'No'];

type NewPollDialogProps = {
  workspaceId: string;
  today: CalendarDay;
  defaultClosesAt: string;
};

function OptionsEditor({ error }: { error?: string }) {
  const [options, setOptions] = useState(STARTING_OPTIONS);

  function update(index: number, value: string) {
    setOptions((current) => current.map((option, at) => (at === index ? value : option)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Options</legend>
      <input type="hidden" name="options" value={options.join('\n')} />
      {options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            aria-label={`Option ${index + 1}`}
            value={option}
            maxLength={100}
            onChange={(event) => update(index, event.target.value)}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={X}
            aria-label={`Remove option ${index + 1}`}
            disabled={options.length <= MIN_OPTIONS}
            onClick={() => setOptions((current) => current.filter((_, at) => at !== index))}
          />
        </div>
      ))}
      {error && <FieldError><Message text={error} /></FieldError>}
      <Button
        variant="ghost"
        size="sm"
        icon={Plus}
        className="self-start"
        disabled={options.length >= MAX_OPTIONS}
        onClick={() => setOptions((current) => [...current, ''])}
      >
        Add option
      </Button>
    </fieldset>
  );
}

export function NewPollDialog({ workspaceId, today, defaultClosesAt }: NewPollDialogProps) {
  const { open, close } = useUrlDialog(NEW_POLL_DIALOG);
  const [state, formAction, pending] = useActionState(
    createPollAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const errors = state.fieldErrors ?? {};

  return (
    <Modal
      open={open}
      onClose={close}
      title="New poll"
      description="Each unit gets one vote, cast by its representative."
    >
      <form action={formAction} className="flex flex-col gap-4">
        <Field label="Question" error={errors.question?.[0]}>
          <Input name="question" placeholder="Repaint the building façade this winter?" required />
        </Field>
        <Field label="Details" optional error={errors.description?.[0]}>
          <Textarea name="description" maxLength={2000} />
        </Field>
        <OptionsEditor error={errors.options?.[0]} />
        <Field label="Poll closes" helper="Cairo time" error={errors.closesAt?.[0]}>
          <DateTimePicker
            name="closesAt"
            today={today}
            min={today}
            defaultValue={defaultClosesAt}
          />
        </Field>
        {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            Create poll
          </Button>
        </div>
      </form>
    </Modal>
  );
}
