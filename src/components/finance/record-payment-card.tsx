'use client';

import { useActionState, useRef, useState } from 'react';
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

type PayableUnit = { id: string; number: string; balance: number };

type RecordPaymentCardProps = {
  workspaceId: string;
  units: PayableUnit[];
  defaultUnitId: string | null;
};

const INITIAL_STATE: FormState = {};

function unitOptionLabel(unit: PayableUnit) {
  if (unit.balance > 0) {
    return `${unit.number} · owes ${formatEGP(unit.balance)}`;
  }
  return unit.balance < 0
    ? `${unit.number} · credit ${formatEGP(-unit.balance)}`
    : `${unit.number} · paid up`;
}

// Starts at the unit's full balance; paying more leaves credit for the next charge.
function suggestedAmount(unit: PayableUnit | undefined) {
  return unit && unit.balance > 0 ? toAmountInput(unit.balance) : '';
}

export function RecordPaymentCard({ workspaceId, units, defaultUnitId }: RecordPaymentCardProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const showToast = useToast();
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

  useActionSuccess(state, (result) => {
    showToast({
      tone: 'success',
      title: result.message ?? 'Payment recorded',
      body: unit ? `${formatEGP(parseEgpToPiasters(amount) ?? 0)} for ${unit.number}` : undefined,
    });
    setFormKey((key) => key + 1);
  });

  const piasters = parseEgpToPiasters(amount);
  const errors = state.fieldErrors ?? {};

  return (
    <Card id="record-payment" className="scroll-mt-20">
      <CardHeader title="Record payment" />
      <form key={formKey} ref={formRef} action={formAction} className="flex flex-col gap-4 p-5">
        <Field label="Unit" error={errors.unitId?.[0]}>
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
                {unitOptionLabel(option)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label="Amount"
          helper={
            unit && unit.balance > 0
              ? 'Pays the balance in full. Pay more to leave credit.'
              : 'Up to 2 decimals.'
          }
          error={errors.amount?.[0]}
        >
          <MoneyInput key={unitId} name="amount" defaultValue={amount} onAmountChange={setAmount} />
        </Field>
        <Field
          label="Note"
          optional
          helper="Shown on the unit's statement."
          error={errors.description?.[0]}
        >
          <Input name="description" placeholder="e.g. InstaPay · ref 7731 0942" maxLength={200} />
        </Field>
        <Field label="Receipt" optional error={errors.receipt?.[0]}>
          <FileUpload name="receipt" label="Drop a receipt here or" />
        </Field>
        {state.error && <p className="text-sm text-danger-text">{state.error}</p>}
        <Button
          type="submit"
          variant="primary"
          block
          loading={pending}
          disabled={!unit || !piasters}
        >
          {unit && piasters ? `Record ${formatEGP(piasters)} for ${unit.number}` : 'Record payment'}
        </Button>
        <p className="text-xs text-text-3">
          Payments can&apos;t be edited or deleted. The ledger keeps every entry.
        </p>
      </form>
    </Card>
  );
}
