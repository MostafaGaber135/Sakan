import Link from 'next/link';
import type { ExpenseCategory } from '@/generated/prisma/client';
import { EXPENSE_CATEGORY_LABELS } from '@/lib/labels';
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

// Largest first; the leading category is drawn in the accent colour.
export function ExpenseCategoriesCard({
  title,
  categories,
  totalPiasters,
  allHref,
}: ExpenseCategoriesCardProps) {
  return (
    <Card>
      <CardHeader
        title={title}
        aside={
          <Link
            href={allHref}
            className="text-sm font-medium text-accent-text no-underline hover:underline"
          >
            All expenses
          </Link>
        }
      />
      <div className="flex flex-col gap-5 px-5 pt-5 pb-5">
        {categories.length === 0 ? (
          <p className="text-sm text-text-3">No expenses recorded this month.</p>
        ) : (
          categories.map((row, index) => (
            <ShareRow
              key={row.category}
              label={EXPENSE_CATEGORY_LABELS[row.category]}
              value={row.totalPiasters}
              total={categories[0].totalPiasters}
              share={`${percentOf(row.totalPiasters, totalPiasters)}%`}
              amount={formatAmount(row.totalPiasters)}
              lead={index === 0}
            />
          ))
        )}
        <div className="flex items-center justify-between border-t border-border pt-4 text-base">
          <span className="text-text-2">Total · EGP</span>
          <span className="font-semibold tabular-nums">{formatAmount(totalPiasters)}</span>
        </div>
      </div>
    </Card>
  );
}
