import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import { formatCairoDayMonth } from '@/lib/format';
import { getDictionary, getLocale } from '@/server/i18n';
import { formatAmount } from '@/lib/money';
import { Money } from '@/components/ui/money';
import { Pill } from '@/components/ui/pill';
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
};

type ExpensesTableProps = {
  rows: ExpenseRow[];
  sort: { column: 'date' | 'amount'; direction: SortDirection };
  sortHref: (column: 'date' | 'amount') => string;
  totalLabel: string;
  totalPiasters: number;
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

export async function ExpensesTable({
  rows,
  sort,
  sortHref,
  totalLabel,
  totalPiasters,
}: ExpensesTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.expenses.table;
  const directionOf = (column: 'date' | 'amount') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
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
                  <p className="font-medium">{expense.description}</p>
                  <p className="text-xs text-text-3">{expense.createdBy.name}</p>
                </Td>
                <Td>{dictionary.labels.expenseCategories[expense.category]}</Td>
                <Td>
                  <SplitPill method={expense.splitMethod} labels={dictionary.labels.splitMethods} />
                </Td>
                <Td numeric>{formatAmount(expense.amountPiasters)}</Td>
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
