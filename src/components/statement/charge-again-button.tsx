'use client';

import { useActionState, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { Message, useTranslateMessage } from '@/components/i18n/message';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

type ChargeAgainAction = (state: FormState, formData: FormData) => Promise<FormState>;

const INITIAL_STATE: FormState = {};

function ChargeAgainForm({
  action,
  period,
  onClose,
}: {
  action: ChargeAgainAction;
  period: string;
  onClose: () => void;
}) {
  const showToast = useToast();
  const text = useDictionary().finance.cancel;
  const translate = useTranslateMessage();
  const [state, formAction, pending] = useActionState(action, INITIAL_STATE);

  useActionSuccess(state, (result) => {
    onClose();
    showToast({ tone: 'success', title: translate(result.message ?? text.done) });
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="period" value={period} />
      {state.error && (
        <p role="alert" className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onClose}>
          {text.keep}
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          {text.chargeAgainSubmit}
        </Button>
      </div>
    </form>
  );
}

/** Charges a cancelled month's fee again, by hand. The monthly job never does. */
export function ChargeAgainButton({
  action,
  period,
  unitNumber,
}: {
  action: ChargeAgainAction;
  period: string;
  unitNumber: string;
}) {
  const [open, setOpen] = useState(false);
  const text = useDictionary().finance.cancel;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
      >
        <RotateCcw size={14} strokeWidth={2} aria-hidden />
        {text.chargeAgain}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={text.chargeAgainTitle(period)}
        description={text.chargeAgainBody(unitNumber)}
      >
        <ChargeAgainForm action={action} period={period} onClose={() => setOpen(false)} />
      </Modal>
    </>
  );
}
