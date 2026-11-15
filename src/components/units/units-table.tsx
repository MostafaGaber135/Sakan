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
import { balanceStatus } from '@/lib/balances';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary } from '@/server/i18n';
import { unitLabels } from '@/lib/unit-label';
import { BalancePill, balanceTextClass } from '@/components/money/balance-pill';

type UnitResident = { userId: string; name: string; type: string; isRepresentative: boolean };

export type UnitRow = {
  id: string;
  number: string;
  building: { name: string };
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
  /** Beside the unit panel: floor, occupants, residents and the status word (the balance colour says it) make room for the balance. */
  compact?: boolean;
};

const MAX_AVATARS = 2;

type TableText = Dictionary['units']['table'];

function ResidentsCell({ unit, text }: { unit: UnitRow; text: TableText }) {
  const lead = unit.representative;
  if (!lead) {
    return <span className="whitespace-nowrap text-text-3">{text.noResidents}</span>;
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
      {lead.type === 'TENANT' && <span className="text-sm text-text-3">{text.tenant}</span>}
      {others > 0 && <span className="text-sm text-text-3">+{others}</span>}
    </div>
  );
}

/** The number on one line; the building, when another building repeats the number, small below it. */
function UnitName({ unit, repeated }: { unit: UnitRow; repeated: boolean }) {
  return (
    <span className="flex flex-col">
      <span className="whitespace-nowrap">{unit.number}</span>
      {repeated && (
        <span className="text-xs font-normal whitespace-nowrap text-text-3">
          {unit.building.name}
        </span>
      )}
    </span>
  );
}

export async function UnitsTable({
  rows,
  selectedUnitId,
  showBalances,
  unitHref,
  sortHref,
  sort,
  totals,
  compact = false,
}: UnitsTableProps) {
  const text = (await getDictionary()).units.table;
  // Labelled within the rows shown, so one building's tab never repeats its own name.
  const labels = unitLabels(rows);
  const directionOf = (column: UnitSortColumn) =>
    sort.column === column ? sort.direction : undefined;

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <SortHeader label={text.unit} href={sortHref('unit')} direction={directionOf('unit')} />
            {!compact && <Th numeric>{text.floor}</Th>}
            <SortHeader
              label={text.area}
              href={sortHref('area')}
              direction={directionOf('area')}
              align="end"
            />
            {!compact && <Th numeric>{text.occupants}</Th>}
            {!compact && <Th>{text.residents}</Th>}
            {showBalances && (
              <>
                {!compact && <Th aria-label={text.status} />}
                <SortHeader
                  label={text.balance}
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
                    prefetch={false}
                    scroll={false}
                    className="text-text no-underline hover:underline"
                  >
                    <UnitName unit={unit} repeated={labels.get(unit.id) !== unit.number} />
                  </Link>
                </Td>
                {!compact && <Td numeric>{unit.floor}</Td>}
                <Td numeric>{unit.areaSqm}</Td>
                {!compact && <Td numeric>{unit.occupants}</Td>}
                {!compact && (
                  <Td>
                    <ResidentsCell unit={unit} text={text} />
                  </Td>
                )}
                {showBalances && (
                  <>
                    {!compact && (
                      <Td align="end">
                        <BalancePill balance={unit.balance} />
                      </Td>
                    )}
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
          <Td>{text.totalUnits(totals.count)}</Td>
          {!compact && <Td />}
          <Td numeric>{totals.areaSqm.toLocaleString('en-US')}</Td>
          {!compact && <Td numeric>{totals.occupants}</Td>}
          {!compact && <Td />}
          {showBalances && (
            <>
              {!compact && <Td />}
              <Td numeric>
                <Money
                  piasters={totals.owedPiasters}
                  tone={totals.owedPiasters > 0 ? 'owed' : 'neutral'}
                  suffix={text.owed}
                />
              </Td>
            </>
          )}
        </TotalRow>
      </Table>
    </TableWrap>
  );
}

export async function UnitsList({
  rows,
  showBalances,
  unitHref,
}: {
  rows: UnitRow[];
  showBalances: boolean;
  unitHref: (unitId: string) => string;
}) {
  const dictionary = await getDictionary();
  const labels = unitLabels(rows);
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((unit) => (
        <li key={unit.id} className="border-b border-border last:border-b-0">
          <Link
            href={unitHref(unit.id)}
            prefetch={false}
            className="flex min-h-14 items-center gap-3 px-4 py-3 text-text no-underline"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{labels.get(unit.id)}</span>
              <span className="block text-xs text-text-3">
                {dictionary.units.table.mobileMeta(unit.floor, unit.areaSqm, unit.occupants)}
              </span>
            </span>
            {showBalances && (
              <BalanceFigure
                balance={unit.balance}
                word={dictionary.workspaces.balance[balanceStatus(unit.balance)]}
              />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function BalanceFigure({ balance, word }: { balance: number; word: string }) {
  const tone = balanceTextClass(balance);
  return (
    <span className="text-end">
      <span className={cx('block tabular-nums', tone)}>{formatAmount(Math.abs(balance))}</span>
      <span className={cx('block text-xs', balance === 0 ? 'text-text-3' : tone)}>{word}</span>
    </span>
  );
}
