import { Vote } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { Badge } from '@/components/ui/pill';

type MyUnitCardProps = {
  number: string;
  balance: number;
  isRepresentative: boolean;
  currentMonth: string;
  statementHref: string;
};

// Colour never carries the meaning alone: "owed", "credit" or "Paid up" always sits beside it.
function balanceNote(balance: number, currentMonth: string) {
  if (balance > 0) {
    return { text: `owed · includes ${currentMonth}`, className: 'text-danger-text' };
  }
  if (balance < 0) {
    return { text: 'credit', className: 'text-success-text' };
  }
  return { text: 'Paid up', className: 'text-text-3' };
}

export function MyUnitCard({
  number,
  balance,
  isRepresentative,
  currentMonth,
  statementHref,
}: MyUnitCardProps) {
  const note = balanceNote(balance, currentMonth);

  return (
    <Card>
      <div className="flex flex-col gap-1 border-b border-border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-h3">{number}</h2>
          {isRepresentative && <Badge icon={Vote}>Representative</Badge>}
        </div>
        <p className="mt-2 text-sm text-text-3">Balance</p>
        <p className="text-num">
          <Money piasters={balance} tone="auto" />
        </p>
        <p className={`text-xs ${note.className}`}>{note.text}</p>
      </div>
      <div className="p-3">
        <ButtonLink href={statementHref} variant="secondary" block>
          View statement
        </ButtonLink>
      </div>
    </Card>
  );
}
