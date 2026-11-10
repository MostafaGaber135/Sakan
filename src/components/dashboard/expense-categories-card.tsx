import Link from 'next/link';
import { Receipt } from 'lucide-react';
import type { ExpenseCategory } from '@/generated/prisma/client';
import { getDictionary, getLocale } from '@/server/i18n';
import { formatAmount } from '@/lib/money';
import { percentOf, ShareRow } from '@/components/ui/bar';
import { Card, CardHeader } from '@/components/ui/card';

type CategoryTotal = { category: ExpenseCategory; totalPiasters: number };

type ExpenseCategoriesCardProps = {
  title: string;
  categories: CategoryTotal[];
  totalPiasters: number;
  allHref: string;
};

export async function ExpenseCategoriesCard({
  title,
  categories,
  totalPiasters,
  allHref,
}: ExpenseCategoriesCardProps) {
  const dictionary = await getDictionary();
  const text = dictionary.dashboard;
  return (
    <Card>
      <CardHeader
        title={title}
        aside={
          <Link
            href={allHref}
            className="text-sm font-medium text-accent-text no-underline hover:underline"
          >
            {text.allExpenses}
          </Link>
        }
      />
      <div className="flex flex-1 flex-col gap-5 p-5">
        {categories.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
            <span className="grid size-10 place-items-center rounded-[10px] border border-border bg-surface-2 text-text-3">
              <Receipt size={18} strokeWidth={1.75} aria-hidden />
            </span>
            <p className="text-sm text-text-3">{text.noExpensesThisMonth}</p>
          </div>
        ) : (
          categories.map((row, index) => (
            <ShareRow
              key={row.category}
              label={dictionary.labels.expenseCategories[row.category]}
              value={row.totalPiasters}
              total={categories[0].totalPiasters}
              share={`${percentOf(row.totalPiasters, totalPiasters)}%`}
              amount={formatAmount(row.totalPiasters)}
              lead={index === 0}
            />
          ))
        )}
        <div className="flex items-center justify-between border-t border-border pt-4 text-base">
          <span className="text-text-2">{text.totalEgp}</span>
          <span className="font-semibold tabular-nums">{formatAmount(totalPiasters)}</span>
        </div>
      </div>
    </Card>
  );
}
