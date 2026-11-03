// Totals, sorting and category rows for one month of expenses on the expenses screen.
// Pure functions over the expenses the page already loaded.
import type { ExpenseCategory, SplitMethod } from '@/generated/prisma/client';
import { EXPENSE_CATEGORY_LABELS } from '@/lib/labels';
import { firstParam, oneOf, type SearchParams } from '@/lib/search-params';

type MonthExpense = {
  amountPiasters: number;
  splitMethod: SplitMethod | null;
  spentOn: Date;
  createdAt: Date;
};

const EXPENSE_SORTS = ['date', 'amount'] as const;
const DIRECTIONS = ['asc', 'desc'] as const;

export function parseExpenseQuery(params: SearchParams) {
  return {
    sort: oneOf(firstParam(params, 'sort'), EXPENSE_SORTS, 'date'),
    direction: oneOf(firstParam(params, 'dir'), DIRECTIONS, 'desc'),
  };
}

export function sortExpenses<Expense extends MonthExpense>(
  expenses: Expense[],
  { sort, direction }: ReturnType<typeof parseExpenseQuery>,
) {
  return [...expenses].sort((a, b) => {
    const order =
      sort === 'amount'
        ? a.amountPiasters - b.amountPiasters
        : a.spentOn.getTime() - b.spentOn.getTime() ||
          a.createdAt.getTime() - b.createdAt.getTime();
    return direction === 'asc' ? order : -order;
  });
}

/** What the fund paid alone and what was billed on to the units. */
export function expenseTotals(expenses: MonthExpense[]) {
  const shared = expenses.filter((expense) => expense.splitMethod !== null);
  const sum = (items: MonthExpense[]) =>
    items.reduce((total, item) => total + item.amountPiasters, 0);
  return {
    totalPiasters: sum(expenses),
    count: expenses.length,
    fundOnlyPiasters: sum(expenses.filter((expense) => expense.splitMethod === null)),
    sharedPiasters: sum(shared),
    sharedCount: shared.length,
  };
}

/** Every category, largest first, with the ones nothing was spent on at the end. */
export function categoryRows(byCategory: { category: ExpenseCategory; totalPiasters: number }[]) {
  const spent = new Map(byCategory.map((row) => [row.category, row.totalPiasters]));
  return (Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[])
    .map((category) => ({ category, totalPiasters: spent.get(category) ?? 0 }))
    .sort((a, b) => b.totalPiasters - a.totalPiasters);
}
