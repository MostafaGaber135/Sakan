'use client';

import { useActionState, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { FeeMethod } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { feePlanChange, feePlanPreview } from '@/lib/fees';
import {
  formatAmount,
  formatEGP,
  parseEgpToPiasters,
  toAmountInput,
  type FeePlanInput,
} from '@/lib/money';
import { setFeePlanAction } from '@/server/actions/ledger';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { Modal } from '@/components/ui/modal';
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

type FeePlanText = ReturnType<typeof useDictionary>['finance']['feePlan'];

function formatFactor(factor: number) {
  return factor >= 10 ? String(Math.round(factor)) : String(Number(factor.toFixed(1)));
}

/** Old rate, new rate and the new monthly total, before a change is saved. */
function ConfirmRateChange({
  change,
  text,
  onKeep,
  onConfirm,
}: {
  change: NonNullable<ReturnType<typeof feePlanChange>>;
  text: FeePlanText;
  onKeep: () => void;
  onConfirm: () => void;
}) {
  const rate = (plan: FeePlanInput) =>
    text.rate(
      formatEGP(plan.amountPiasters),
      plan.method === 'BY_AREA' ? text.perSqm : text.perUnit,
    );
  const rows = [
    { label: text.currentRate, value: rate(change.current), testId: 'current-rate' },
    { label: text.newRate, value: rate(change.next), testId: 'new-rate', strong: true },
    {
      label: text.currentTotal,
      value: formatEGP(change.currentTotalPiasters),
      testId: 'current-total',
    },
    {
      label: text.newTotal,
      value: formatEGP(change.nextTotalPiasters),
      testId: 'new-total',
      strong: true,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <dl className="flex flex-col gap-1.5 rounded-md bg-surface-2 px-4 py-3 text-sm text-text-2">
        {rows.map((row) => (
          <div key={row.testId} className="flex justify-between gap-3">
            <dt>{row.label}</dt>
            <dd
              data-testid={row.testId}
              className={row.strong ? 'font-semibold text-text tabular-nums' : 'tabular-nums'}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {change.suspiciousFactor !== null && (
        <p role="alert" className="flex gap-2 text-sm text-danger-text">
          <AlertTriangle size={18} strokeWidth={2} aria-hidden className="mt-0.5 shrink-0" />
          {change.grows
            ? text.bigger(formatFactor(change.suspiciousFactor))
            : text.smaller(formatFactor(change.suspiciousFactor))}
        </p>
      )}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onKeep}>
          {text.keep}
        </Button>
        <Button variant="primary" onClick={onConfirm}>
          {text.confirm}
        </Button>
      </div>
    </div>
  );
}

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
  const formRef = useRef<HTMLFormElement>(null);
  const [confirming, setConfirming] = useState(false);
  const confirmed = useRef(false);

  const piasters = parseEgpToPiasters(amount);
  const preview = piasters ? feePlanPreview({ method, amountPiasters: piasters }, units) : null;
  // Compare numbers: the saved plan comes back as "100.00" while the field may say "100".
  const changed = method !== plan?.method || piasters !== plan?.amountPiasters;
  const change = piasters ? feePlanChange(plan, { method, amountPiasters: piasters }, units) : null;

  // A rate typed by mistake (a payment amount, say) changes every unit's next charge: changing a
  // saved plan is confirmed first. Enter in the field comes here too.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    if (change && !confirmed.current) {
      event.preventDefault();
      setConfirming(true);
    }
    confirmed.current = false;
  };

  return (
    <Card>
      <CardHeader title={text.title} aside={lastChanged && text.lastChanged(lastChanged)} />
      <form
        ref={formRef}
        action={formAction}
        onSubmit={onSubmit}
        className="flex flex-col gap-5 p-5"
      >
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
      <Modal
        open={confirming && change !== null}
        onClose={() => setConfirming(false)}
        title={text.confirmTitle}
        description={text.confirmBody}
      >
        {change && (
          <ConfirmRateChange
            change={change}
            text={text}
            onKeep={() => setConfirming(false)}
            onConfirm={() => {
              confirmed.current = true;
              setConfirming(false);
              formRef.current?.requestSubmit();
            }}
          />
        )}
      </Modal>
    </Card>
  );
}
