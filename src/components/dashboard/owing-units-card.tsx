import Link from 'next/link';
import { Card, CardHeader } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { getDictionary } from '@/server/i18n';

type OwingUnit = {
  id: string;
  number: string;
  balance: number;
  representative: { name: string } | null;
};

type OwingUnitsCardProps = {
  units: OwingUnit[];
  allHref: string;
  statementHref: (unitId: string) => string;
  reminderNote: string;
};

export async function OwingUnitsCard({
  units,
  allHref,
  statementHref,
  reminderNote,
}: OwingUnitsCardProps) {
  const text = (await getDictionary()).dashboard;
  return (
    <Card className="flex flex-col">
      <CardHeader
        title={text.unitsThatOwe}
        aside={
          <Link
            href={allHref}
            className="text-sm font-medium text-accent-text no-underline hover:underline"
          >
            {text.allBalances}
          </Link>
        }
      />
      {units.length === 0 ? (
        <p className="px-5 py-6 text-sm text-text-3">{text.everyUnitPaid}</p>
      ) : (
        <ul>
          {units.map((unit) => (
            <li key={unit.id} className="border-b border-border last:border-b-0">
              <Link
                href={statementHref(unit.id)}
                className="flex min-h-14 items-center gap-6 px-5 text-text no-underline hover:bg-surface-2"
              >
                <span className="w-12 font-medium">{unit.number}</span>
                <span className="min-w-0 flex-1 truncate text-text-2">
                  {unit.representative?.name ?? text.noResident}
                </span>
                <Money piasters={unit.balance} tone="auto" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-auto border-t border-border px-5 py-3 text-sm text-text-3">{reminderNote}</p>
    </Card>
  );
}
