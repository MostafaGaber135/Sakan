import { Pill } from '@/components/ui/pill';

// Owed balances are above zero, credit below; the word always travels with the colour.
export function BalancePill({ balance }: { balance: number }) {
  if (balance > 0) {
    return (
      <Pill tone="danger" dot>
        Owes
      </Pill>
    );
  }
  if (balance < 0) {
    return (
      <Pill tone="success" dot>
        Credit
      </Pill>
    );
  }
  return <Pill dot>Paid up</Pill>;
}

export type BalanceStatus = 'owes' | 'paid' | 'credit';

export function balanceStatus(balance: number): BalanceStatus {
  if (balance > 0) {
    return 'owes';
  }
  return balance < 0 ? 'credit' : 'paid';
}

const STATUS_TEXT_CLASSES: Record<BalanceStatus, string> = {
  owes: 'text-danger-text',
  paid: '',
  credit: 'text-success-text',
};

const STATUS_WORDS: Record<BalanceStatus, string> = {
  owes: 'owes',
  paid: 'paid up',
  credit: 'credit',
};

export function balanceTextClass(balance: number) {
  return STATUS_TEXT_CLASSES[balanceStatus(balance)];
}

export function balanceWord(balance: number) {
  return STATUS_WORDS[balanceStatus(balance)];
}
