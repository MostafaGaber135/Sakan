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
import { useDictionary } from '@/components/i18n/locale-provider';

type FeePlanCardProps = {
  workspaceId: string;
  plan: { method: FeeMethod; amountPiasters: number } | null;
  lastChanged: string | null;
  units: { id: string; number: string; areaSqm: number }[];
};

const INITIAL_STATE: FormState = {};

export function FeePlanCard({ workspaceId, plan, lastChanged, units }: FeePlanCardProps) {
  const initialAmount = plan ? toAmountInput(plan.amountPiasters) : '';
  const [method, setMethod] = useState<FeeMethod>(plan?.method ?? 'BY_AREA');
  const [amount, setAmount] = useState(initialAmount);
  const showToast = useToast();
  const text = useDictionary().finance.feePlan;
  const [state, formAction, pending] = useActionState(
    setFeePlanAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  useActionSuccess(state, () => showToast({ tone: 'success', title: text.saved }));

  const piasters = parseEgpToPiasters(amount);
  const preview = piasters ? feePlanPreview({ method, amountPiasters: piasters }, units) : null;
  // Compared as numbers: the saved plan comes back as "100.00" while the field may read "100".
  const changed = method !== plan?.method || piasters !== plan?.amountPiasters;

  return (
    <Card>
      <CardHeader title={text.title} aside={lastChanged && text.lastChanged(lastChanged)} />
      <form action={formAction} className="flex flex-col gap-5 p-5">
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{text.howCalculated}</span>
          <div className="max-w-80">
            <SegmentedChoices<FeeMethod>
              block
              name="method"
              label={text.howCalculated}
              defaultValue={method}
              onChange={setMethod}
              options={[
                { value: 'FIXED', label: text.fixed },
                { value: 'BY_AREA', label: text.byArea },
              ]}
            />
          </div>
        </div>
        <Field
          label={text.monthlyRate}
          helper={method === 'BY_AREA' ? text.byAreaHelp : text.fixedHelp}
          error={state.fieldErrors?.amount?.[0] ?? state.error}
        >
          <MoneyInput
            name="amount"
            defaultValue={initialAmount}
            onAmountChange={setAmount}
            suffix={method === 'BY_AREA' ? text.perSqm : text.perUnit}
            className="max-w-70"
          />
        </Field>
        {preview && (
          <dl className="flex flex-col gap-1.5 rounded-md bg-surface-2 px-4 py-3 text-sm text-text-2">
            <div className="flex justify-between gap-3">
              <dt>
                {text.monthlyTotal(preview.unitCount, preview.totalAreaSqm.toLocaleString('en-US'))}
              </dt>
              <dd className="font-semibold text-text">
                <Money piasters={preview.totalPiasters} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{text.smallest(preview.smallest.unit.number, preview.smallest.unit.areaSqm)}</dt>
              <dd className="tabular-nums">{formatAmount(preview.smallest.fee)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{text.largest(preview.largest.unit.number, preview.largest.unit.areaSqm)}</dt>
              <dd className="tabular-nums">{formatAmount(preview.largest.fee)}</dd>
            </div>
          </dl>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={!changed || !piasters} loading={pending}>
            {text.save}
          </Button>
          <span className="text-xs text-text-3">
            {changed ? text.changedNote : text.unchangedNote}
          </span>
        </div>
      </form>
    </Card>
  );
}
