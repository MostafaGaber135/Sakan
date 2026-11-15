'use client';

import { useActionState, useState } from 'react';
import { Undo2 } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { Message } from '@/components/i18n/message';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

type CancelAction = (state: FormState, formData: FormData) => Promise<FormState>;

type CancelEntryButtonProps = {
  /** The server action, already bound to the workspace and the entry. */
  action: CancelAction;
  label: string;
  title: string;
  body: string;
};

const INITIAL_STATE: FormState = {};
const REASON_MAX_LENGTH = 200;

function CancelEntryForm({ action, onClose }: { action: CancelAction; onClose: () => void }) {
  const showToast = useToast();
  const text = useDictionary().finance.cancel;
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);

  useActionSuccess(state, () => {
    onClose();
    showToast({ tone: 'success', title: text.done });
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label={text.reason} error={state.fieldErrors?.reason?.[0]}>
        <Input
          name="reason"
          required
          maxLength={REASON_MAX_LENGTH}
          placeholder={text.reasonPlaceholder}
        />
      </Field>
      {state.error && (
        <p role="alert" className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onClose}>
          {text.keep}
        </Button>
        <Button type="submit" variant="destructive" loading={pending}>
          {text.submit}
        </Button>
      </div>
    </form>
  );
}

/** Asks why, then cancels a payment or an expense with an opposite entry. */
export function CancelEntryButton({ action, label, title, body }: CancelEntryButtonProps) {
  const [open, setOpen] = useState(false);
  // A new key per opening gives a fresh form, without the last reason or error.
  const [opening, setOpening] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpening((count) => count + 1);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1 text-xs font-medium text-danger-text hover:underline"
      >
        <Undo2 size={12} strokeWidth={1.75} aria-hidden />
        {label}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={title} description={body}>
        <CancelEntryForm key={opening} action={action} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}
