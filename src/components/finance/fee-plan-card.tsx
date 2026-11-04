'use client';

import { useActionState, useState } from 'react';
import type { FeeMethod } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { feePlanPreview } from '@/lib/fees';
import { formatAmount, parseEgpToPiasters, toAmountInput } from '@/lib/money';
import { setFeePlanAction } from '@/server/actions/ledger';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { Money } from '@/components/ui/money';
import { SegmentedChoices } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

type FeePlanCardProps = {
  workspaceId: string;
  plan: { method: FeeMethod; amountPiasters: number } | null;
  lastChanged: string | null;
  units: { id: string; number: string; areaSqm: number }[];
};

const INITIAL_STATE: FormState = {};

const METHOD_HELP: Record<FeeMethod, string> = {
  FIXED: 'Every unit pays the same amount.',
  BY_AREA: "Multiplied by each unit's area.",
};

export function FeePlanCard({ workspaceId, plan, lastChanged, units }: FeePlanCardProps) {
  const initialAmount = plan ? toAmountInput(plan.amountPiasters) : '';
  const [method, setMethod] = useState<FeeMethod>(plan?.method ?? 'BY_AREA');
  const [amount, setAmount] = useState(initialAmount);
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    setFeePlanAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  useActionSuccess(state, () => showToast({ tone: 'success', title: 'Fee plan saved' }));

  const piasters = parseEgpToPiasters(amount);
  const preview = piasters ? feePlanPreview({ method, amountPiasters: piasters }, units) : null;
  const changed = method !== plan?.method || amount !== initialAmount;

  return (
    <Card>
      <CardHeader title="Fee plan" aside={lastChanged && `Last changed ${lastChanged}`} />
      <form action={formAction} className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">How fees are calculated</span>
          <div className="max-w-80">
            <SegmentedChoices<FeeMethod>
              block
              name="method"
              label="How fees are calculated"
              defaultValue={method}
              onChange={setMethod}
              options={[
                { value: 'FIXED', label: 'Fixed per unit' },
                { value: 'BY_AREA', label: 'Per m²' },
              ]}
            />
          </div>
        </div>
        <Field
          label="Monthly rate"
          helper={METHOD_HELP[method]}
          error={state.fieldErrors?.amount?.[0] ?? state.error}
        >
          <MoneyInput
            name="amount"
            defaultValue={initialAmount}
            onAmountChange={setAmount}
            suffix={method === 'BY_AREA' ? 'per m²' : 'per unit'}
            className="max-w-70"
          />
        </Field>
        {preview && (
          <dl className="flex flex-col gap-1.5 rounded-md bg-surface-2 px-4 py-3 text-sm text-text-2">
            <div className="flex justify-between gap-3">
              <dt>
                Monthly total · {preview.unitCount} units,{' '}
                {preview.totalAreaSqm.toLocaleString('en-US')} m²
              </dt>
              <dd className="font-semibold text-text">
                <Money piasters={preview.totalPiasters} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>
                Smallest · {preview.smallest.unit.number}, {preview.smallest.unit.areaSqm} m²
              </dt>
              <dd className="tabular-nums">{formatAmount(preview.smallest.fee)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>
                Largest · {preview.largest.unit.number}, {preview.largest.unit.areaSqm} m²
              </dt>
              <dd className="tabular-nums">{formatAmount(preview.largest.fee)}</dd>
            </div>
          </dl>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!changed || !piasters} loading={pending}>
            Save fee plan
          </Button>
          <span className="text-xs text-text-3">
            {changed
              ? 'New rates apply from the next charge.'
              : 'No changes. New rates apply from the next charge.'}
          </span>
        </div>
      </form>
    </Card>
  );
}
