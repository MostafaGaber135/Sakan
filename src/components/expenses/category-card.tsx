import type { ExpenseCategory } from '@/generated/prisma/client';
import { getDictionary } from '@/server/i18n';
import { formatAmount } from '@/lib/money';
import { Bar } from '@/components/ui/bar';
import { Card, CardHeader } from '@/components/ui/card';

type CategoryCardProps = {
  rows: { category: ExpenseCategory; totalPiasters: number }[];
};

export async function CategoryCard({ rows }: CategoryCardProps) {
  const dictionary = await getDictionary();
  const names = dictionary.labels.expenseCategories;
  const text = dictionary.expenses.categories;
  const spent = rows.filter((row) => row.totalPiasters > 0);
  const unused = rows.filter((row) => row.totalPiasters === 0);
  const largest = spent[0]?.totalPiasters ?? 0;

  return (
    <Card>
      <CardHeader title={text.title} aside={text.largestFirst} />
      <ul className="flex flex-col gap-4 p-5">
        {spent.map((row, index) => (
          <li key={row.category} className="flex flex-col gap-2">
            <div className="flex justify-between text-base">
              <span>{names[row.category]}</span>
              <span className="tabular-nums">{formatAmount(row.totalPiasters)}</span>
            </div>
            <Bar
              value={row.totalPiasters}
              total={largest}
              lead={index === 0}
              label={names[row.category]}
            />
          </li>
        ))}
      </ul>
      {unused.length > 0 && (
        <p className="mt-auto border-t border-border px-5 py-3 text-xs text-text-3">
          {text.nothingOn(unused.map((row) => names[row.category]).join('، '))}
        </p>
      )}
    </Card>
  );
}
