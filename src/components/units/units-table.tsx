import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import { formatAmount } from '@/lib/money';
import { Avatar } from '@/components/ui/avatar';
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
import { cx } from '@/lib/class-names';
import { balanceWord } from '@/lib/balances';
import { BalancePill, balanceTextClass } from '@/components/money/balance-pill';

type UnitResident = { userId: string; name: string; type: string; isRepresentative: boolean };

export type UnitRow = {
  id: string;
  number: string;
  floor: number;
  areaSqm: number;
  occupants: number;
  balance: number;
  residents: UnitResident[];
  representative: UnitResident | null;
};

type UnitSortColumn = 'unit' | 'area' | 'balance';

type UnitsTableProps = {
  rows: UnitRow[];
  selectedUnitId: string | null;
  showBalances: boolean;
  unitHref: (unitId: string) => string;
  sortHref: (column: UnitSortColumn) => string;
  sort: { column: UnitSortColumn; direction: SortDirection };
  totals: { count: number; areaSqm: number; occupants: number; owedPiasters: number };
};

const MAX_AVATARS = 2;

function ResidentsCell({ unit }: { unit: UnitRow }) {
  const lead = unit.representative;
  if (!lead) {
    return <span className="text-text-3">No residents</span>;
  }
  const others = unit.residents.length - 1;
  return (
    <div className="flex items-center gap-2">
      <span className="flex">
        {unit.residents.slice(0, MAX_AVATARS).map((resident, index) => (
          <Avatar
            key={resident.userId}
            name={resident.name}
            size="xs"
            className={
              index > 0
                ? '-ms-1.5 shadow-[0_0_0_2px_var(--surface)]'
                : 'shadow-[0_0_0_2px_var(--surface)]'
            }
          />
        ))}
      </span>
      <span className="truncate">{lead.name}</span>
      {lead.type === 'TENANT' && <span className="text-sm text-text-3">tenant</span>}
      {others > 0 && <span className="text-sm text-text-3">+{others}</span>}
    </div>
  );
}

export function UnitsTable({
  rows,
  selectedUnitId,
  showBalances,
  unitHref,
  sortHref,
  sort,
  totals,
}: UnitsTableProps) {
  const directionOf = (column: UnitSortColumn) =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <SortHeader label="Unit" href={sortHref('unit')} direction={directionOf('unit')} />
            <Th numeric>Floor</Th>
            <SortHeader
              label="Area m²"
              href={sortHref('area')}
              direction={directionOf('area')}
              align="end"
            />
            <Th numeric>Occupants</Th>
            <Th>Residents</Th>
            {showBalances && (
              <>
                <Th aria-label="Status" />
                <SortHeader
                  label="Balance"
                  href={sortHref('balance')}
                  direction={directionOf('balance')}
                  align="end"
                />
              </>
            )}
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((unit) => (
              <MotionTr key={unit.id} selected={unit.id === selectedUnitId}>
                <Td className="font-medium">
                  <Link
                    href={unitHref(unit.id)}
                    scroll={false}
                    className="text-text no-underline hover:underline"
                  >
                    {unit.number}
                  </Link>
                </Td>
                <Td numeric>{unit.floor}</Td>
                <Td numeric>{unit.areaSqm}</Td>
                <Td numeric>{unit.occupants}</Td>
                <Td>
                  <ResidentsCell unit={unit} />
                </Td>
                {showBalances && (
                  <>
                    <Td align="end">
                      <BalancePill balance={unit.balance} />
                    </Td>
                    <Td numeric className={balanceTextClass(unit.balance)}>
                      {formatAmount(Math.abs(unit.balance))}
                    </Td>
                  </>
                )}
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
        <TotalRow>
          <Td>{totals.count} units</Td>
          <Td />
          <Td numeric>{totals.areaSqm.toLocaleString('en-US')}</Td>
          <Td numeric>{totals.occupants}</Td>
          <Td />
          {showBalances && (
            <>
              <Td />
              <Td numeric>
                <Money
                  piasters={totals.owedPiasters}
                  tone={totals.owedPiasters > 0 ? 'owed' : 'neutral'}
                  suffix="owed"
                />
              </Td>
            </>
          )}
        </TotalRow>
      </Table>
    </TableWrap>
  );
}

export function UnitsList({
  rows,
  showBalances,
  unitHref,
}: {
  rows: UnitRow[];
  showBalances: boolean;
  unitHref: (unitId: string) => string;
}) {
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((unit) => (
        <li key={unit.id} className="border-b border-border last:border-b-0">
          <Link
            href={unitHref(unit.id)}
            className="flex min-h-14 items-center gap-3 px-4 py-3 text-text no-underline"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{unit.number}</span>
              <span className="block text-xs text-text-3">
                Floor {unit.floor} · {unit.areaSqm} m² · {unit.occupants} people
              </span>
            </span>
            {showBalances && <BalanceFigure balance={unit.balance} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function BalanceFigure({ balance }: { balance: number }) {
  const tone = balanceTextClass(balance);
  return (
    <span className="text-end">
      <span className={cx('block tabular-nums', tone)}>{formatAmount(Math.abs(balance))}</span>
      <span className={cx('block text-xs', balance === 0 ? 'text-text-3' : tone)}>
        {balanceWord(balance)}
      </span>
    </span>
  );
}
