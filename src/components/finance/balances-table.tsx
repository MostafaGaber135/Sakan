import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { formatCairoDate } from '@/lib/format';
import { formatAmount } from '@/lib/money';
import { Money } from '@/components/ui/money';
import { IsolatedParts } from '@/components/ui/isolated-parts';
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
import type { Dictionary, Locale } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';

export type BalanceRowData = {
  id: string;
  number: string;
  label: string;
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
  statementHref: (unitId: string) => string;
  totals: { owedPiasters: number; creditPiasters: number; netPiasters: number };
  footer: ReactNode;
};

export async function BalancesTable({
  rows,
  selectedUnitId,
  sort,
  sortHref,
  recordHref,
  statementHref,
  totals,
  footer,
}: BalancesTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.finance.table;
  const directionOf = (column: 'unit' | 'balance') =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap footer={footer}>
      <Table>
        <thead>
          <tr>
            <SortHeader label={text.unit} href={sortHref('unit')} direction={directionOf('unit')} />
            <Th>{text.representative}</Th>
            <Th>{text.lastPayment}</Th>
            <Th>{text.status}</Th>
            <SortHeader
              label={text.balance}
              href={sortHref('balance')}
              direction={directionOf('balance')}
              align="end"
            />
            <Th aria-label={text.actions} />
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => (
              <MotionTr key={row.id} selected={row.id === selectedUnitId}>
                <Td className="font-medium">
                  <Link
                    href={statementHref(row.id)}
                    prefetch={false}
                    className="text-text no-underline hover:underline"
                  >
                    {row.label}
                  </Link>
                </Td>
                <Td>{row.representative?.name ?? <span className="text-text-3">—</span>}</Td>
                <Td className="whitespace-nowrap">
                  {row.lastPaymentAt ? (
                    formatCairoDate(row.lastPaymentAt, locale)
                  ) : (
                    <span className="text-text-3">{text.never}</span>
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
                    prefetch={false}
                    scroll={false}
                    className="text-sm font-medium text-text no-underline hover:underline"
                  >
                    {dictionary.finance.recordPayment}
                  </Link>
                </Td>
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
        <TotalRow>
          <Td colSpan={4}>
            {text.owed} <Money piasters={totals.owedPiasters} tone="owed" /> · {text.credit}{' '}
            <Money piasters={totals.creditPiasters} tone="credit" />
          </Td>
          <Td numeric>{formatAmount(totals.netPiasters)}</Td>
          <Td align="end" className="text-xs font-normal text-text-3">
            {text.net}
          </Td>
        </TotalRow>
      </Table>
    </TableWrap>
  );
}

function lastPaidText(row: BalanceRowData, text: Dictionary['finance']['table'], locale: Locale) {
  return row.lastPaymentAt
    ? text.lastPaid(formatCairoDate(row.lastPaymentAt, locale))
    : text.noPayments;
}

export async function BalancesList({
  rows,
  statementHref,
}: {
  rows: BalanceRowData[];
  statementHref: (unitId: string) => string;
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.finance.table;
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((row) => (
        <li key={row.id} className="border-b border-border last:border-b-0">
          <Link
            href={statementHref(row.id)}
            prefetch={false}
            className="flex min-h-14 items-center gap-3 px-4 py-3 text-text no-underline"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{row.label}</span>
              <span className="truncate text-xs text-text-3">
                <IsolatedParts
                  parts={[row.representative?.name, lastPaidText(row, text, locale)]}
                />
              </span>
            </span>
            <span className={`font-medium tabular-nums ${balanceTextClass(row.balance)}`}>
              {formatAmount(Math.abs(row.balance))}
            </span>
            <ChevronRight
              size={18}
              strokeWidth={2}
              aria-hidden
              className="icon-flip shrink-0 text-text-3"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
