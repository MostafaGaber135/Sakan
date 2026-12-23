'use client';

import { useActionState, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { updateMoveInDateAction } from '@/server/actions/resident';
import { Message, useTranslateMessage } from '@/components/i18n/message';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

type MoveInDateButtonProps = {
  workspaceId: string;
  residencyId: string;
  residentName: string;
  /** The current move-in day in Cairo, YYYY-MM-DD. */
  movedIn: string;
  /** Today in Cairo, YYYY-MM-DD: a move-in date cannot be later. */
  today: string;
};

const INITIAL_STATE: FormState = {};

function MoveInForm({
  workspaceId,
  residencyId,
  movedIn,
  today,
  onClose,
}: Omit<MoveInDateButtonProps, 'residentName'> & { onClose: () => void }) {
  const text = useDictionary().units.panel.moveIn;
  const translate = useTranslateMessage();
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    updateMoveInDateAction.bind(null, workspaceId, residencyId),
    INITIAL_STATE,
  );

  useActionSuccess(state, (result) => {
    onClose();
    showToast({ tone: 'success', title: translate(result.message ?? '') });
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label={text.label} error={state.fieldErrors?.movedIn?.[0]}>
        <Input type="date" name="movedIn" defaultValue={movedIn} max={today} required />
      </Field>
      {state.error && (
        <p role="alert" className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onClose}>
          {text.cancel}
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          {text.save}
        </Button>
      </div>
    </form>
  );
}

/** Lets an admin correct when a resident moved in, which decides what of the statement they see. */
export function MoveInDateButton({ residentName, ...props }: MoveInDateButtonProps) {
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(0);
  const text = useDictionary().units.panel.moveIn;
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpening((count) => count + 1);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
      >
        <CalendarDays size={14} strokeWidth={2} aria-hidden />
        {text.button}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={text.title(residentName)}
        description={text.body}
      >
        <MoveInForm key={opening} {...props} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}
