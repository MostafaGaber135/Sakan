import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatCairoDate } from '@/lib/format';
import { formatAmount } from '@/lib/money';
import { Money } from '@/components/ui/money';
import {
  SortHeader,
  Table,
  TableWrap,
  Td,
  Th,
  TotalRow,
  type SortDirection,
} from '@/components/ui/table';
import { BalancePill, balanceTextClass } from '@/components/money/balance-pill';

export type BalanceRowData = {
  id: string;
  number: string;
  balance: number;
  representative: { name: string } | null;
  lastPaymentAt: Date | null;
};

type BalancesTableProps = {
  rows: BalanceRowData[];
  selectedUnitId: string | null;
  sort: { column: 'unit' | 'balance'; direction: SortDirection };
  sortHref: (column: 'unit' | 'balance') => string;
  recordHref: (unitId: string) => string;
  totals: { owedPiasters: number; creditPiasters: number; netPiasters: number };
  footer: ReactNode;
};

export function BalancesTable({
  rows,
  selectedUnitId,
  sort,
  sortHref,
  recordHref,
  totals,
  footer,
}: BalancesTableProps) {
  const directionOf = (column: 'unit' | 'balance') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <SortHeader label="Unit" href={sortHref('unit')} direction={directionOf('unit')} />
            <Th>Representative</Th>
            <Th>Last payment</Th>
            <Th>Status</Th>
            <SortHeader
              label="Balance"
              href={sortHref('balance')}
              direction={directionOf('balance')}
              align="end"
            />
            <Th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => (
              <MotionTr key={row.id} selected={row.id === selectedUnitId}>
                <Td className="font-medium">{row.number}</Td>
                <Td>{row.representative?.name ?? <span className="text-text-3">—</span>}</Td>
                <Td className="whitespace-nowrap">
                  {row.lastPaymentAt ? (
                    formatCairoDate(row.lastPaymentAt)
                  ) : (
                    <span className="text-text-3">Never</span>
                  )}
                </Td>
                <Td>
                  <BalancePill balance={row.balance} />
                </Td>
                <Td numeric className={balanceTextClass(row.balance)}>
                  {formatAmount(Math.abs(row.balance))}
                </Td>
                <Td align="end">
                  <Link
                    href={recordHref(row.id)}
                    scroll={false}
                    className="text-sm font-medium text-text no-underline hover:underline"
                  >
                    Record payment
                  </Link>
                </Td>
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
        <TotalRow>
          <Td colSpan={4}>
            Owed <Money piasters={totals.owedPiasters} tone="owed" /> · Credit{' '}
            <Money piasters={totals.creditPiasters} tone="credit" />
          </Td>
          <Td numeric>{formatAmount(totals.netPiasters)}</Td>
          <Td align="end" className="text-xs font-normal text-text-3">
            net
          </Td>
        </TotalRow>
      </Table>
      {footer}
    </TableWrap>
  );
}

function lastPaidText(row: BalanceRowData) {
  return row.lastPaymentAt ? `last paid ${formatCairoDate(row.lastPaymentAt)}` : 'no payments yet';
}

export function BalancesList({
  rows,
  statementHref,
}: {
  rows: BalanceRowData[];
  statementHref: (unitId: string) => string;
}) {
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((row) => (
        <li key={row.id} className="border-b border-border last:border-b-0">
          <Link
            href={statementHref(row.id)}
            className="flex min-h-14 items-center gap-3 px-4 py-3 text-text no-underline"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{row.number}</span>
              <span className="truncate text-xs text-text-3">
                {[row.representative?.name, lastPaidText(row)].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className={`font-medium tabular-nums ${balanceTextClass(row.balance)}`}>
              {formatAmount(Math.abs(row.balance))}
            </span>
            <ChevronRight
              size={16}
              strokeWidth={1.75}
              aria-hidden
              className="icon-flip shrink-0 text-text-3"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
