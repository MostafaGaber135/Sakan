'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useEffect, useRef, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { formatEGP, parseEgpToPiasters, toAmountInput } from '@/lib/money';
import { recordPaymentAction } from '@/server/actions/ledger';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { FileUpload } from '@/components/ui/file-upload';
import { Input, Select } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';
import type { Dictionary } from '@/lib/i18n';
import { paymentOutcome } from '@/lib/payment-outcome';

type PayableUnit = { id: string; label: string; balance: number };

type RecordPaymentCardProps = {
  workspaceId: string;
  units: PayableUnit[];
  defaultUnitId: string | null;
};

const INITIAL_STATE: FormState = {};

/** The statement's "Record payment" button and the mobile button link here. */
const RECORD_PAYMENT_ANCHOR = 'record-payment';

/** Brings the form into view and puts the cursor in the amount, ready to type. */
function focusAmount(card: HTMLElement | null) {
  const input = card?.querySelector<HTMLInputElement>('input[data-field="amount"]');
  if (!card || !input) {
    return;
  }
  const top = card.getBoundingClientRect().top;
  if (top < 0 || top > window.innerHeight * 0.5) {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    card.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'auto' });
  }
  input.focus({ preventScroll: true });
  input.select();
}

function unitOptionLabel(unit: PayableUnit, text: Dictionary['finance']['payment']) {
  if (unit.balance > 0) {
    return text.owes(unit.label, formatEGP(unit.balance));
  }
  return unit.balance < 0
    ? text.credit(unit.label, formatEGP(-unit.balance))
    : text.paidUp(unit.label);
}

/** So a partial payment is never called "in full". */
function amountHelper(
  unit: PayableUnit | undefined,
  piasters: number | null,
  text: Dictionary['finance']['payment'],
) {
  const outcome = unit ? paymentOutcome(unit.balance, piasters) : null;
  if (!outcome) {
    return text.decimals;
  }
  if (outcome.kind === 'paysInFull') {
    return text.paysInFull;
  }
  const amount = formatEGP(outcome.piasters);
  return outcome.kind === 'leavesOwing' ? text.leavesOwing(amount) : text.leavesCredit(amount);
}

function suggestedAmount(unit: PayableUnit | undefined) {
  return unit && unit.balance > 0 ? toAmountInput(unit.balance) : '';
}

export function RecordPaymentCard({ workspaceId, units, defaultUnitId }: RecordPaymentCardProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const showToast = useToast();
  const dictionary = useDictionary();
  const text = dictionary.finance.payment;
  const [unitId, setUnitId] = useState(
    defaultUnitId ?? units.find((unit) => unit.balance > 0)?.id ?? units[0]?.id ?? '',
  );
  const unit = units.find((item) => item.id === unitId);
  const [amount, setAmount] = useState(suggestedAmount(unit));
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(
    recordPaymentAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  // One key per payment: made when the form opens, sent again with a double click or a retry, so
  // the server records the payment once. Only a recorded payment makes a new one.
  const paymentKey = useRef<string | null>(null);
  useEffect(() => {
    paymentKey.current ??= crypto.randomUUID();
  }, []);
  // Opened from a statement or a "Record payment" link: the unit is chosen, so go to the amount.
  useEffect(() => {
    const focusIfLinked = () => {
      if (window.location.hash === `#${RECORD_PAYMENT_ANCHOR}`) {
        focusAmount(cardRef.current);
      }
    };
    const frame = requestAnimationFrame(focusIfLinked);
    // A link to the form on this page (the phone header's button). Next.js changes the hash with
    // history.pushState, which fires no hashchange, so watch the click itself.
    const onClick = (event: MouseEvent) => {
      const link =
        event.target instanceof Element
          ? event.target.closest<HTMLAnchorElement>(`a[href$="#${RECORD_PAYMENT_ANCHOR}"]`)
          : null;
      if (link && new URL(link.href).pathname === window.location.pathname) {
        requestAnimationFrame(() => focusAmount(cardRef.current));
      }
    };
    window.addEventListener('hashchange', focusIfLinked);
    document.addEventListener('click', onClick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', focusIfLinked);
      document.removeEventListener('click', onClick);
    };
  }, []);
  const submit = (formData: FormData) => {
    paymentKey.current ??= crypto.randomUUID();
    formData.set('idempotencyKey', paymentKey.current);
    formAction(formData);
  };

  useActionSuccess(state, (result) => {
    showToast({
      tone: 'success',
      title: result.message ?? text.recorded,
      body: unit
        ? text.recordedBody(formatEGP(parseEgpToPiasters(amount) ?? 0), unit.label)
        : undefined,
    });
    paymentKey.current = crypto.randomUUID();
    setAmount('');
    setFormKey((key) => key + 1);
  });

  const piasters = parseEgpToPiasters(amount);
  const errors = state.fieldErrors ?? {};

  return (
    <Card ref={cardRef} id={RECORD_PAYMENT_ANCHOR} className="scroll-mt-20">
      <CardHeader title={text.title} />
      <form key={formKey} ref={formRef} action={submit} className="flex flex-col gap-4 p-5">
        <Field label={text.unit} error={errors.unitId?.[0]}>
          <Select
            name="unitId"
            value={unitId}
            onChange={(event) => {
              const next = units.find((item) => item.id === event.target.value);
              setUnitId(event.target.value);
              setAmount(suggestedAmount(next));
            }}
          >
            {units.map((option) => (
              <option key={option.id} value={option.id}>
                {unitOptionLabel(option, text)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={text.amount}
          helper={amountHelper(unit, piasters, text)}
          error={errors.amount?.[0]}
        >
          <MoneyInput key={unitId} name="amount" defaultValue={amount} onAmountChange={setAmount} />
        </Field>
        <Field label={text.note} optional helper={text.noteHelper} error={errors.description?.[0]}>
          <Input name="description" placeholder={text.notePlaceholder} maxLength={200} />
        </Field>
        <Field label={text.receipt} optional error={errors.receipt?.[0]}>
          <FileUpload name="receipt" label={dictionary.ui.dropReceipt} />
        </Field>
        {state.error && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          block
          loading={pending}
          disabled={!unit || !piasters}
        >
          {unit && piasters ? text.recordFor(formatEGP(piasters), unit.label) : text.title}
        </Button>
        <p className="text-xs text-text-3">{text.permanent}</p>
      </form>
    </Card>
  );
}
