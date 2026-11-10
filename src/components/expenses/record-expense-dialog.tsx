'use client';

import { Message } from '@/components/i18n/message';
import { CheckCircle2 } from 'lucide-react';
import { useActionState, useState } from 'react';
import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import type { CalendarDay } from '@/lib/calendar';
import { toIsoDate } from '@/lib/calendar';
import { splitShares, splitWeight } from '@/lib/expense-split';
import type { FormState } from '@/lib/form-state';
import { EXPENSE_CATEGORY_LABELS, SPLIT_METHOD_LABELS } from '@/lib/labels';
import { formatAmount, formatEGP, parseEgpToPiasters } from '@/lib/money';
import { pluralize } from '@/lib/text';
import { recordExpenseAction } from '@/server/actions/expense';
import { Button } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/choice';
import { FadeValue } from '@/components/motion/fade-value';
import { DatePicker } from '@/components/ui/date-pickers';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Table, TableWrap, Td, Th, TotalRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { Modal } from '@/components/ui/modal';
import { expenseSchema } from '@/lib/validators/ledger';
import { RECORD_EXPENSE_DIALOG } from '@/lib/dialogs';

type SplitUnit = { id: string; number: string; areaSqm: number; occupants: number };
type SplitChoice = SplitMethod | 'NONE';

const INITIAL_STATE: FormState = {};
const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];

function splitDescriptions(units: SplitUnit[]): Record<SplitChoice, string> {
  const area = units.reduce((sum, unit) => sum + unit.areaSqm, 0);
  const people = units.reduce((sum, unit) => sum + unit.occupants, 0);
  return {
    NONE: 'Paid from the fund',
    EQUAL: `Same share for ${pluralize(units.length, 'unit')}`,
    BY_AREA: `Weighted by ${area.toLocaleString('en-US')} m²`,
    BY_OCCUPANTS: `Weighted by ${pluralize(people, 'person', 'people')}`,
  };
}

function basisLabel(method: SplitMethod, unit: SplitUnit, total: number) {
  const weight = splitWeight(method, unit);
  if (method === 'BY_AREA') {
    return `${weight} of ${total.toLocaleString('en-US')} m²`;
  }
  return method === 'BY_OCCUPANTS' ? `${weight} of ${total} people` : `1 of ${total}`;
}

function SharePreview({
  method,
  amount,
  units,
}: {
  method: SplitChoice;
  amount: number | null;
  units: SplitUnit[];
}) {
  if (method === 'NONE') {
    return <p className="text-sm text-text-3">No unit is charged. The fund pays the whole bill.</p>;
  }
  const shares = amount ? splitShares(amount, method, units) : null;
  if (!shares) {
    return <p className="text-sm text-text-3">Enter an amount to see each unit&apos;s share.</p>;
  }
  const total = units.reduce((sum, unit) => sum + splitWeight(method, unit), 0);
  return (
    <div className="flex flex-col gap-3">
      <TableWrap>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Unit</Th>
              <Th>Basis</Th>
              <Th numeric>Share · EGP</Th>
            </tr>
          </thead>
          <tbody>
            {units.map((unit, index) => (
              <tr key={unit.id}>
                <Td className="py-2 font-medium">{unit.number}</Td>
                <Td className="py-2 text-text-3">{basisLabel(method, unit, total)}</Td>
                <Td numeric className="py-2">
                  <FadeValue value={formatAmount(shares[index])} />
                </Td>
              </tr>
            ))}
          </tbody>
          <TotalRow>
            <Td colSpan={2}>{pluralize(units.length, 'unit')}</Td>
            <Td numeric>
              <FadeValue value={formatAmount(shares.reduce((sum, share) => sum + share, 0))} />
            </Td>
          </TotalRow>
        </Table>
      </TableWrap>
      <p className="flex items-center gap-1.5 text-xs text-text-3">
        <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden className="text-success-text" />
        Shares add up to the bill exactly. Leftover piasters go to the largest remainders.
      </p>
    </div>
  );
}

type RecordExpenseDialogProps = {
  workspaceId: string;
  units: SplitUnit[];
  today: CalendarDay;
};

export function RecordExpenseDialog({ workspaceId, units, today }: RecordExpenseDialogProps) {
  const { open, close } = useUrlDialog(RECORD_EXPENSE_DIALOG);
  const { formProps, errorFor, reset } = useFormValidation(expenseSchema);
  const [method, setMethod] = useState<SplitChoice>('NONE');
  const [amount, setAmount] = useState('');
  const [formKey, setFormKey] = useState(0);
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    recordExpenseAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: 'Expense recorded' });
    setFormKey((key) => key + 1);
    setAmount('');
    setMethod('NONE');
    reset();
    close();
  });

  const piasters = parseEgpToPiasters(amount);
  const descriptions = splitDescriptions(units);

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      title="Record expense"
      description="Pick a split method and enter the amount — each unit's share updates as you type."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          key={formKey}
          action={formAction}
          {...formProps}
          className="flex flex-col gap-4 border-border lg:border-e lg:pe-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" error={errorFor('category', state.fieldErrors)}>
              <Select name="category" defaultValue="MAINTENANCE">
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {EXPENSE_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Spent on" error={errorFor('spentOn', state.fieldErrors)}>
              <DatePicker name="spentOn" today={today} defaultValue={toIsoDate(today)} />
            </Field>
          </div>
          <Field label="Description" error={errorFor('description', state.fieldErrors)}>
            <Input
              name="description"
              placeholder="e.g. Generator diesel — October"
              maxLength={200}
            />
          </Field>
          <Field
            label="Amount"
            helper="Up to 2 decimals."
            error={errorFor('amount', state.fieldErrors)}
          >
            <MoneyInput name="amount" onAmountChange={setAmount} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Split between units</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(['NONE', 'EQUAL', 'BY_AREA', 'BY_OCCUPANTS'] as const).map((choice) => (
                <RadioCard
                  key={choice}
                  name="splitMethod"
                  value={choice}
                  label={choice === 'NONE' ? 'No split' : SPLIT_METHOD_LABELS[choice]}
                  description={descriptions[choice]}
                  indicatorId="split-method"
                  checked={method === choice}
                  onChange={() => setMethod(choice)}
                />
              ))}
            </div>
          </fieldset>
          {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
          <div>
            <Button type="submit" variant="primary" loading={pending}>
              {piasters ? `Record ${formatEGP(piasters)}` : 'Record expense'}
            </Button>
          </div>
        </form>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-h3">Each unit&apos;s share</h3>
            <span className="text-xs text-text-3">
              {method === 'NONE' ? 'No split' : SPLIT_METHOD_LABELS[method]}
            </span>
          </div>
          <SharePreview method={method} amount={piasters} units={units} />
        </section>
      </div>
    </Modal>
  );
}
