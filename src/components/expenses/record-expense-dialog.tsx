'use client';

import { CheckCircle2 } from 'lucide-react';
import { useActionState, useState } from 'react';
import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import type { CalendarDay } from '@/lib/calendar';
import { toIsoDate } from '@/lib/calendar';
import { splitShares, splitWeight } from '@/lib/expense-split';
import type { FormState } from '@/lib/form-state';
import type { Dictionary } from '@/lib/i18n';
import { EXPENSE_CATEGORY_LABELS } from '@/lib/labels';
import { formatAmount, formatEGP, parseEgpToPiasters } from '@/lib/money';
import { recordExpenseAction } from '@/server/actions/expense';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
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

type SplitUnit = { id: string; label: string; areaSqm: number; occupants: number };
type SplitChoice = SplitMethod | 'NONE';
type DialogText = Dictionary['expenses']['dialog'];

const INITIAL_STATE: FormState = {};
const CATEGORIES = Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[];
const SPLIT_CHOICES: readonly SplitChoice[] = ['NONE', 'EQUAL', 'BY_AREA', 'BY_OCCUPANTS'];

function splitDescriptions(units: SplitUnit[], text: DialogText): Record<SplitChoice, string> {
  const area = units.reduce((sum, unit) => sum + unit.areaSqm, 0);
  const people = units.reduce((sum, unit) => sum + unit.occupants, 0);
  return {
    NONE: text.choices.NONE(),
    EQUAL: text.choices.EQUAL(units.length),
    BY_AREA: text.choices.BY_AREA(area.toLocaleString('en-US')),
    BY_OCCUPANTS: text.choices.BY_OCCUPANTS(people),
  };
}

function basisLabel(method: SplitMethod, unit: SplitUnit, total: number, text: DialogText) {
  const weight = splitWeight(method, unit);
  if (method === 'BY_AREA') {
    return text.basis.BY_AREA(weight, total.toLocaleString('en-US'));
  }
  return method === 'BY_OCCUPANTS'
    ? text.basis.BY_OCCUPANTS(weight, total)
    : text.basis.EQUAL(total);
}

function SharePreview({
  method,
  amount,
  units,
  text,
}: {
  method: SplitChoice;
  amount: number | null;
  units: SplitUnit[];
  text: DialogText;
}) {
  if (method === 'NONE') {
    return <p className="text-sm text-text-3">{text.fundPays}</p>;
  }
  const shares = amount ? splitShares(amount, method, units) : null;
  if (!shares) {
    return <p className="text-sm text-text-3">{text.enterAmount}</p>;
  }
  const total = units.reduce((sum, unit) => sum + splitWeight(method, unit), 0);
  return (
    <div className="flex flex-col gap-3">
      <TableWrap>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>{text.unit}</Th>
              <Th>{text.basisColumn}</Th>
              <Th numeric>{text.share}</Th>
            </tr>
          </thead>
          <tbody>
            {units.map((unit, index) => (
              <tr key={unit.id}>
                <Td className="py-2 font-medium">{unit.label}</Td>
                <Td className="py-2 text-text-3">{basisLabel(method, unit, total, text)}</Td>
                <Td numeric className="py-2">
                  <FadeValue value={formatAmount(shares[index])} />
                </Td>
              </tr>
            ))}
          </tbody>
          <TotalRow>
            <Td colSpan={2}>{text.units(units.length)}</Td>
            <Td numeric>
              <FadeValue value={formatAmount(shares.reduce((sum, share) => sum + share, 0))} />
            </Td>
          </TotalRow>
        </Table>
      </TableWrap>
      <p className="flex items-center gap-1.5 text-xs text-text-3">
        <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden className="text-success-text" />
        {text.exact}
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
  const [method, setMethod] = useState<SplitChoice>('NONE');
  const [amount, setAmount] = useState('');
  const [formKey, setFormKey] = useState(0);
  const showToast = useToast();
  const dictionary = useDictionary();
  const text = dictionary.expenses.dialog;
  const splitLabel = (choice: SplitChoice) =>
    choice === 'NONE' ? text.noSplit : dictionary.labels.splitMethods[choice];
  const [state, formAction, pending] = useActionState(
    recordExpenseAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const { formProps, errorFor, formError, reset } = useFormValidation(expenseSchema, formAction);

  // Closing, saved or not, starts the next opening from a blank form without old errors.
  const closeFresh = () => {
    setFormKey((key) => key + 1);
    setAmount('');
    setMethod('NONE');
    reset();
    close();
  };

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.recorded });
    closeFresh();
  });

  const piasters = parseEgpToPiasters(amount);
  const descriptions = splitDescriptions(units, text);

  return (
    <Modal
      open={open}
      onClose={closeFresh}
      size="lg"
      title={text.title}
      description={text.description}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          key={formKey}
          action={formAction}
          {...formProps}
          className="flex flex-col gap-4 border-border lg:border-e lg:pe-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={text.category} error={errorFor('category', state.fieldErrors)}>
              <Select name="category" defaultValue="MAINTENANCE">
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {dictionary.labels.expenseCategories[category]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={text.spentOn} error={errorFor('spentOn', state.fieldErrors)}>
              <DatePicker name="spentOn" today={today} defaultValue={toIsoDate(today)} />
            </Field>
          </div>
          <Field label={text.descriptionLabel} error={errorFor('description', state.fieldErrors)}>
            <Input name="description" placeholder={text.descriptionPlaceholder} maxLength={200} />
          </Field>
          <Field
            label={text.amount}
            helper={text.decimals}
            error={errorFor('amount', state.fieldErrors)}
          >
            <MoneyInput name="amount" onAmountChange={setAmount} />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">{text.splitBetween}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {SPLIT_CHOICES.map((choice) => (
                <RadioCard
                  key={choice}
                  name="splitMethod"
                  value={choice}
                  label={splitLabel(choice)}
                  description={descriptions[choice]}
                  indicatorId="split-method"
                  checked={method === choice}
                  onChange={() => setMethod(choice)}
                />
              ))}
            </div>
          </fieldset>
          {formError(state.error) && (
            <p className="text-sm text-danger-text">
              <Message text={formError(state.error) ?? ''} />
            </p>
          )}
          <div>
            <Button type="submit" variant="primary" loading={pending}>
              {piasters ? text.recordAmount(formatEGP(piasters)) : text.title}
            </Button>
          </div>
        </form>
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h3 className="text-h3">{text.eachShare}</h3>
            <span className="text-xs text-text-3">{splitLabel(method)}</span>
          </div>
          <SharePreview method={method} amount={piasters} units={units} text={text} />
        </section>
      </div>
    </Modal>
  );
}
