import { notFound } from 'next/navigation';
import { Download } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getFeePlan, listChargedUnitIds, listUnitBalanceDetails } from '@/server/services/ledger';
import { can } from '@/lib/permissions';
import { balanceTotals, countByStatus, parseBalanceQuery, shapeBalances } from '@/lib/balances';
import { chargePreview } from '@/lib/fees';
import { formatCairoDate, formatCairoTime } from '@/lib/format';
import { isValidPeriod, periodOf } from '@/lib/money';
import { workspacePath } from '@/lib/paths';
import { MONTHLY_CHARGES_SCHEDULE, nextMonthlyRun } from '@/lib/schedule';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { pluralize } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { Money } from '@/components/ui/money';
import { PageFeedbackAlert, PageFeedbackProvider } from '@/components/ui/page-feedback';
import { PageHeader } from '@/components/ui/page-header';
import { TableFooter } from '@/components/ui/table';
import { SegmentedControl } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { BalancesTable } from '@/components/finance/balances-table';
import { FeePlanCard } from '@/components/finance/fee-plan-card';
import { GenerateChargesCard } from '@/components/finance/generate-charges-card';
import { RecordPaymentCard } from '@/components/finance/record-payment-card';

const STATUS_CHIPS = [
  { value: 'all', label: 'All' },
  { value: 'owes', label: 'Owes' },
  { value: 'paid', label: 'Paid up' },
  { value: 'credit', label: 'Credit' },
] as const;

export default async function FinancePage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/finance'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const canManageFees = can(membership.role, 'fees:manage');
  const canRecordPayments = can(membership.role, 'payments:record');
  if (!canManageFees && !canRecordPayments) {
    notFound();
  }

  const now = new Date();
  const currentPeriod = periodOf(now);
  const requestedPeriod = firstParam(search, 'period');
  const period =
    requestedPeriod && isValidPeriod(requestedPeriod) ? requestedPeriod : currentPeriod;
  const selectedUnitId = firstParam(search, 'unit') ?? null;

  const [plan, units, chargedUnitIds] = await Promise.all([
    getFeePlan(workspaceId),
    listUnitBalanceDetails(workspaceId),
    listChargedUnitIds(workspaceId, period),
  ]);

  const query = parseBalanceQuery(search);
  const counts = countByStatus(units);
  const { visible, total } = shapeBalances(units, query);
  const basePath = workspacePath(workspaceId, 'finance');
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const nextRun = nextMonthlyRun(MONTHLY_CHARGES_SCHEDULE, now);

  return (
    <PageFeedbackProvider>
      <MobileHeader title="Money" backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader
          title="Finance"
          description="Fees, monthly charges and payments. The ledger is append-only: corrections are new entries."
          actions={
            <ButtonLink href={`${basePath}/balances.csv`} icon={Download} prefetch={false}>
              Export balances
            </ButtonLink>
          }
        />
      </div>
      <PageFeedbackAlert />

      {canManageFees && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <FeePlanCard
            workspaceId={workspaceId}
            plan={plan}
            lastChanged={plan ? formatCairoDate(plan.updatedAt) : null}
            units={units}
          />
          <GenerateChargesCard
            workspaceId={workspaceId}
            period={period}
            currentPeriod={currentPeriod}
            periodHref={(next) => link({ period: next })}
            autoNote={`Auto on the 1st, ${formatCairoTime(nextRun)}`}
            preview={chargePreview(plan, units, chargedUnitIds)}
            hasPlan={plan !== null}
          />
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-h2">Unit balances</h2>
            <SegmentedControl
              label="Filter by balance"
              items={STATUS_CHIPS.map((chip) => ({
                href: link({ status: chip.value === 'all' ? null : chip.value, show: null }),
                label: chip.label,
                count: counts[chip.value],
                active: query.status === chip.value,
              }))}
            />
          </div>
          <BalancesTable
            rows={visible}
            selectedUnitId={selectedUnitId}
            sort={{ column: query.sort, direction: query.direction }}
            sortHref={(column) => {
              const next = nextSort(column, { sort: query.sort, direction: query.direction });
              return link({ sort: next.sort, dir: next.direction });
            }}
            recordHref={(unitId) => `${link({ unit: unitId })}#record-payment`}
            totals={balanceTotals(units)}
            footer={
              <TableFooter>
                <span>
                  Showing {visible.length} of {pluralize(total, 'unit')}
                </span>
                {visible.length < total && (
                  <ButtonLink href={link({ show: 'all' })} size="sm" scroll={false}>
                    Show all
                  </ButtonLink>
                )}
              </TableFooter>
            }
          />
          <p className="text-sm text-text-3 md:hidden">
            Owed <Money piasters={balanceTotals(units).owedPiasters} tone="owed" />
          </p>
        </section>
        {canRecordPayments && units.length > 0 && (
          <RecordPaymentCard
            key={selectedUnitId ?? 'none'}
            workspaceId={workspaceId}
            units={units}
            defaultUnitId={selectedUnitId}
          />
        )}
      </div>
    </PageFeedbackProvider>
  );
}
