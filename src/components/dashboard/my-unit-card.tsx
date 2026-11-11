import { Vote } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { Badge } from '@/components/ui/pill';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary } from '@/server/i18n';

type MyUnitCardProps = {
  number: string;
  balance: number;
  isRepresentative: boolean;
  currentMonth: string;
  statementHref: string;
};

function balanceNote(
  balance: number,
  currentMonth: string,
  text: Dictionary['dashboard']['myUnit'],
) {
  if (balance > 0) {
    return { text: text.owedIncludes(currentMonth), className: 'text-danger-text' };
  }
  if (balance < 0) {
    return { text: text.credit, className: 'text-success-text' };
  }
  return { text: text.paidUp, className: 'text-text-3' };
}

export async function MyUnitCard({
  number,
  balance,
  isRepresentative,
  currentMonth,
  statementHref,
}: MyUnitCardProps) {
  const text = (await getDictionary()).dashboard.myUnit;
  const note = balanceNote(balance, currentMonth, text);

  return (
    <Card>
      <div className="flex flex-col gap-1 border-b border-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-h3">{number}</h2>
          {isRepresentative && <Badge icon={Vote}>{text.representative}</Badge>}
        </div>
        <p className="mt-2 text-sm text-text-3">{text.balance}</p>
        <p className="text-num">
          <Money animated piasters={balance} tone="auto" />
        </p>
        <p className={`text-xs ${note.className}`}>{note.text}</p>
      </div>
      <div className="p-3">
        <ButtonLink href={statementHref} variant="secondary" block>
          {text.viewStatement}
        </ButtonLink>
      </div>
    </Card>
  );
}
