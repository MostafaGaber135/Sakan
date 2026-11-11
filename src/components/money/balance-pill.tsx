import { balanceStatus, type BalanceStatus } from '@/lib/balances';
import { Pill, type PillTone } from '@/components/ui/pill';
import { getDictionary } from '@/server/i18n';

const STATUS_TONES: Record<BalanceStatus, PillTone> = {
  owes: 'danger',
  paid: 'neutral',
  credit: 'success',
};

const STATUS_TEXT_CLASSES: Record<BalanceStatus, string> = {
  owes: 'text-danger-text',
  paid: '',
  credit: 'text-success-text',
};

export async function BalancePill({ balance }: { balance: number }) {
  const status = balanceStatus(balance);
  const labels = (await getDictionary()).labels.balancePills;
  return (
    <Pill tone={STATUS_TONES[status]} dot>
      {labels[status]}
    </Pill>
  );
}

export function balanceTextClass(balance: number) {
  return STATUS_TEXT_CLASSES[balanceStatus(balance)];
}
