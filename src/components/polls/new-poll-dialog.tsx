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
import { useDictionary } from '@/components/i18n/locale-provider';

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 10;
const INITIAL_STATE: FormState = {};

type NewPollDialogProps = {
  workspaceId: string;
  today: CalendarDay;
  defaultClosesAt: string;
};

function OptionsEditor({ error }: { error?: string }) {
  const text = useDictionary().community.polls.create;
  const [options, setOptions] = useState(text.startingOptions);

  function update(index: number, value: string) {
    setOptions((current) => current.map((option, at) => (at === index ? value : option)));
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">{text.options}</legend>
      <input type="hidden" name="options" value={options.join('\n')} />
      {options.map((option, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            aria-label={text.option(index + 1)}
            value={option}
            maxLength={100}
            onChange={(event) => update(index, event.target.value)}
          />
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={X}
            aria-label={text.removeOption(index + 1)}
            disabled={options.length <= MIN_OPTIONS}
            onClick={() => setOptions((current) => current.filter((_, at) => at !== index))}
          />
        </div>
      ))}
      {error && (
        <FieldError>
          <Message text={error} />
        </FieldError>
      )}
      <Button
        variant="ghost"
        size="sm"
        icon={Plus}
        className="self-start"
        disabled={options.length >= MAX_OPTIONS}
        onClick={() => setOptions((current) => [...current, ''])}
      >
        {text.addOption}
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
  const dictionary = useDictionary();
  const text = dictionary.community.polls.create;

  return (
    <Modal open={open} onClose={close} title={text.title} description={text.description}>
      <form action={formAction} className="flex flex-col gap-4">
        <Field label={text.question} error={errors.question?.[0]}>
          <Input name="question" placeholder={text.questionPlaceholder} required />
        </Field>
        <Field label={text.details} optional error={errors.description?.[0]}>
          <Textarea name="description" maxLength={2000} />
        </Field>
        <OptionsEditor error={errors.options?.[0]} />
        <Field label={text.closes} helper={text.cairoTime} error={errors.closesAt?.[0]}>
          <DateTimePicker
            name="closesAt"
            today={today}
            min={today}
            defaultValue={defaultClosesAt}
          />
        </Field>
        {state.error && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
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
