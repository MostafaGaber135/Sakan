import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import { formatCairoDayMonth } from '@/lib/format';
import { EXPENSE_CATEGORY_LABELS, SPLIT_METHOD_LABELS } from '@/lib/labels';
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

function SplitPill({ method }: { method: SplitMethod | null }) {
  if (!method) {
    return <Pill tone="outline">{SPLIT_METHOD_LABELS.NONE}</Pill>;
  }
  return <Pill tone="accent">{SPLIT_METHOD_LABELS[method]}</Pill>;
}

export function ExpensesTable({
  rows,
  sort,
  sortHref,
  totalLabel,
  totalPiasters,
}: ExpensesTableProps) {
  const directionOf = (column: 'date' | 'amount') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <SortHeader label="Date" href={sortHref('date')} direction={directionOf('date')} />
            <Th>Description</Th>
            <Th>Category</Th>
            <Th>Split</Th>
            <SortHeader
              label="Amount"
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
                <Td className="whitespace-nowrap">{formatCairoDayMonth(expense.spentOn)}</Td>
                <Td>
                  <p className="font-medium">{expense.description}</p>
                  <p className="text-xs text-text-3">{expense.createdBy.name}</p>
                </Td>
                <Td>{EXPENSE_CATEGORY_LABELS[expense.category]}</Td>
                <Td>
                  <SplitPill method={expense.splitMethod} />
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
