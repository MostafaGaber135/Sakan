import { getRouteMember } from '@/server/auth/route-member';
import { listUnitBalanceDetails } from '@/server/services/ledger';
import { csvResponse, notFoundResponse } from '@/server/http';
import { can } from '@/lib/permissions';
import { toCsv } from '@/lib/csv';
import { cairoToday } from '@/lib/dates';
import { toIsoDate } from '@/lib/calendar';
import { formatAmount } from '@/lib/money';
import { balanceWord } from '@/lib/balances';

type RouteContext = { params: Promise<{ workspaceId: string }> };

const HEADER = ['Unit', 'Building', 'Representative', 'Last payment', 'Status', 'Balance (EGP)'];

/** "-2,062.50" → "-2062.50": a plain number spreadsheets can sum. */
function plainAmount(piasters: number) {
  return formatAmount(piasters).replace(/,/g, '');
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { workspaceId } = await params;
  const membership = await getRouteMember(workspaceId);
  if (!membership || !can(membership.role, 'payments:record')) {
    return notFoundResponse();
  }

  const units = await listUnitBalanceDetails(workspaceId);
  const rows = units.map((unit) => [
    unit.number,
    unit.building.name,
    unit.representative?.name ?? '',
    unit.lastPaymentAt ? toIsoDate(cairoToday(unit.lastPaymentAt)) : '',
    balanceWord(unit.balance),
    plainAmount(unit.balance),
  ]);

  return csvResponse(`balances-${toIsoDate(cairoToday())}.csv`, toCsv(HEADER, rows));
}
