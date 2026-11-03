import type { ExpenseCategory } from '@/generated/prisma/client';
import { EXPENSE_CATEGORY_LABELS } from '@/lib/labels';
import { formatAmount } from '@/lib/money';
import { Bar } from '@/components/ui/bar';
import { Card, CardHeader } from '@/components/ui/card';

type CategoryCardProps = {
  rows: { category: ExpenseCategory; totalPiasters: number }[];
};

// Largest first; categories with nothing spent stay listed, without a bar, so the list never jumps.
export function CategoryCard({ rows }: CategoryCardProps) {
  const largest = rows[0]?.totalPiasters ?? 0;

  return (
    <Card>
      <CardHeader title="By category" aside="Largest first" />
      <ul className="flex flex-col gap-4 p-5">
        {rows.map((row, index) =>
          row.totalPiasters === 0 ? (
            <li key={row.category} className="flex justify-between text-base text-text-3">
              <span>{EXPENSE_CATEGORY_LABELS[row.category]}</span>
              <span className="tabular-nums">{formatAmount(0)}</span>
            </li>
          ) : (
            <li key={row.category} className="flex flex-col gap-2">
              <div className="flex justify-between text-base">
                <span>{EXPENSE_CATEGORY_LABELS[row.category]}</span>
                <span className="tabular-nums">{formatAmount(row.totalPiasters)}</span>
              </div>
              <Bar
                value={row.totalPiasters}
                total={largest}
                lead={index === 0}
                label={EXPENSE_CATEGORY_LABELS[row.category]}
              />
            </li>
          ),
        )}
      </ul>
    </Card>
  );
}
