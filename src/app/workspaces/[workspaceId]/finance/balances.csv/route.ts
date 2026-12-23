import { getRouteMember } from '@/server/auth/route-member';
import { listUnitBalanceDetails } from '@/server/services/ledger';
import { csvResponse, notFoundResponse } from '@/server/http';
import { can } from '@/lib/permissions';
import { toCsv } from '@/lib/csv';
import { cairoToday } from '@/lib/dates';
import { toIsoDate } from '@/lib/calendar';
import { formatAmount } from '@/lib/money';
import { balanceStatus } from '@/lib/balances';
import { getDictionary } from '@/server/i18n';

type RouteContext = { params: Promise<{ workspaceId: string }> };

function plainAmount(piasters: number) {
  return formatAmount(piasters).replace(/,/g, '');
}

export async function GET(request: Request, { params }: RouteContext) {
  const { workspaceId } = await params;
  const membership = await getRouteMember(request, workspaceId);
  if (membership instanceof Response) {
    return membership;
  }
  if (!membership || !can(membership.role, 'payments:record')) {
    return notFoundResponse();
  }

  const [units, dictionary] = await Promise.all([
    listUnitBalanceDetails(workspaceId),
    getDictionary(),
  ]);
  const rows = units.map((unit) => [
    unit.number,
    unit.building.name,
    unit.representative?.name ?? '',
    unit.lastPaymentAt ? toIsoDate(cairoToday(unit.lastPaymentAt)) : '',
    dictionary.workspaces.balance[balanceStatus(unit.balance)],
    plainAmount(unit.balance),
  ]);

  return csvResponse(
    `balances-${toIsoDate(cairoToday())}.csv`,
    toCsv(dictionary.finance.csv.header, rows),
  );
}
