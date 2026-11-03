import { balanceStatus, type BalanceStatus } from '@/lib/balances';
import { Pill, type PillTone } from '@/components/ui/pill';

const STATUS_PILLS: Record<BalanceStatus, { tone: PillTone; label: string }> = {
  owes: { tone: 'danger', label: 'Owes' },
  paid: { tone: 'neutral', label: 'Paid up' },
  credit: { tone: 'success', label: 'Credit' },
};

const STATUS_TEXT_CLASSES: Record<BalanceStatus, string> = {
  owes: 'text-danger-text',
  paid: '',
  credit: 'text-success-text',
};

// Owed balances are above zero, credit below; the word always travels with the colour.
export function BalancePill({ balance }: { balance: number }) {
  const { tone, label } = STATUS_PILLS[balanceStatus(balance)];
  return (
    <Pill tone={tone} dot>
      {label}
    </Pill>
  );
}

export function balanceTextClass(balance: number) {
  return STATUS_TEXT_CLASSES[balanceStatus(balance)];
}
