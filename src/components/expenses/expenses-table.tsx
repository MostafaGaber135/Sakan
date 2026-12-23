import type { ReactNode } from 'react';
import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import { formatCairoDayMonth } from '@/lib/format';
import { getDictionary, getLocale } from '@/server/i18n';
import { formatAmount, formatEGP } from '@/lib/money';
import { cx } from '@/lib/class-names';
import type { Dictionary } from '@/lib/i18n';
import { voidExpenseAction } from '@/server/actions/expense';
import { CancelEntryButton } from '@/components/money/cancel-entry-button';
import { Money } from '@/components/ui/money';
import { Pill } from '@/components/ui/pill';
import { isolate } from '@/lib/bidi';
import {
  SortHeader,
  Table,
  TableWrap,
  Td,
  Th,
  TotalRow,
  type SortDirection,
} from '@/components/ui/table';

type ExpenseRow = {
  id: string;
  spentOn: Date;
  description: string;
  category: ExpenseCategory;
  splitMethod: SplitMethod | null;
  amountPiasters: number;
  createdBy: { name: string };
  voidedAt: Date | null;
  voidReason: string | null;
};

type ExpensesTableProps = {
  workspaceId: string;
  canManage: boolean;
  rows: ExpenseRow[];
  sort: { column: 'date' | 'amount'; direction: SortDirection };
  sortHref: (column: 'date' | 'amount') => string;
  totalLabel: string;
  totalPiasters: number;
  /** The count and page links, along the card's bottom edge. */
  footer?: ReactNode;
};

function SplitPill({
  method,
  labels,
}: {
  method: SplitMethod | null;
  labels: Record<SplitMethod | 'NONE', string>;
}) {
  if (!method) {
    return <Pill tone="outline">{labels.NONE}</Pill>;
  }
  return <Pill tone="accent">{labels[method]}</Pill>;
}

function ExpenseDescription({
  expense,
  workspaceId,
  canManage,
  text,
}: {
  expense: ExpenseRow;
  workspaceId: string;
  canManage: boolean;
  text: Dictionary['finance']['cancel'];
}) {
  const cancelled = expense.voidedAt !== null;
  return (
    <div className="flex flex-col items-start">
      <p className="flex flex-wrap items-center gap-2 font-medium">
        <bdi className={cx(cancelled && 'text-text-3 line-through')}>{expense.description}</bdi>
        {cancelled && <Pill tone="neutral">{text.expenseCancelled}</Pill>}
      </p>
      <p className="text-xs text-text-3">
        {cancelled && expense.voidReason
          ? `${isolate(expense.createdBy.name)} · ${isolate(expense.voidReason)}`
          : expense.createdBy.name}
      </p>
      {canManage && !cancelled && (
        <CancelEntryButton
          action={voidExpenseAction.bind(null, workspaceId, expense.id)}
          label={text.expenseButton}
          title={text.expenseTitle}
          body={text.expenseBody(formatEGP(expense.amountPiasters))}
        />
      )}
    </div>
  );
}

export async function ExpensesTable({
  workspaceId,
  canManage,
  rows,
  sort,
  sortHref,
  totalLabel,
  totalPiasters,
  footer,
}: ExpensesTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.expenses.table;
  const directionOf = (column: 'date' | 'amount') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap footer={footer} className="h-full">
      <Table>
        <thead>
          <tr>
            <SortHeader label={text.date} href={sortHref('date')} direction={directionOf('date')} />
            <Th>{text.description}</Th>
            <Th>{text.category}</Th>
            <Th>{text.split}</Th>
            <SortHeader
              label={text.amount}
              href={sortHref('amount')}
              direction={directionOf('amount')}
              align="end"
            />
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((expense) => (
              <MotionTr key={expense.id}>
                <Td className="whitespace-nowrap">
                  {formatCairoDayMonth(expense.spentOn, locale)}
                </Td>
                <Td>
                  <ExpenseDescription
                    expense={expense}
                    workspaceId={workspaceId}
                    canManage={canManage}
                    text={dictionary.finance.cancel}
                  />
                </Td>
                <Td>{dictionary.labels.expenseCategories[expense.category]}</Td>
                <Td>
                  <SplitPill method={expense.splitMethod} labels={dictionary.labels.splitMethods} />
                </Td>
                <Td numeric className={cx(expense.voidedAt && 'text-text-3 line-through')}>
                  {formatAmount(expense.amountPiasters)}
                </Td>
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
        <TotalRow>
          <Td colSpan={4}>{totalLabel}</Td>
          <Td numeric>
            <Money piasters={totalPiasters} />
          </Td>
        </TotalRow>
      </Table>
    </TableWrap>
  );
}
