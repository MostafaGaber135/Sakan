import { PageReveal } from '@/components/motion/page-reveal';
import { notFound } from 'next/navigation';
import { Building2, Download, Plus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getFeePlan, listChargedUnitIds, listUnitBalanceDetails } from '@/server/services/ledger';
import { can } from '@/lib/permissions';
import { balanceTotals, countByStatus, parseBalanceQuery, shapeBalances } from '@/lib/balances';
import { chargePreview } from '@/lib/fees';
import { formatCairoDate, formatCairoTime } from '@/lib/format';
import { isValidPeriod, periodOf } from '@/lib/money';
import { unitStatementPath, workspacePath } from '@/lib/paths';
import { MONTHLY_CHARGES_SCHEDULE, nextMonthlyRun } from '@/lib/schedule';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { pluralize } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Money } from '@/components/ui/money';
import { PageFeedbackAlert, PageFeedbackProvider } from '@/components/ui/page-feedback';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM } from '@/lib/pagination';
import { cx } from '@/lib/class-names';
import { SegmentedControl } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { BalancesList, BalancesTable } from '@/components/finance/balances-table';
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
  const { visible, page } = shapeBalances(units, query);
  const showPaymentCard = canRecordPayments && units.length > 0;
  const pageHref = (number: number) => link({ [PAGE_PARAM]: String(number) });
  const basePath = workspacePath(workspaceId, 'finance');
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const nextRun = nextMonthlyRun(MONTHLY_CHARGES_SCHEDULE, now);
  const totals = balanceTotals(units);

  return (
    <PageFeedbackProvider>
      <PageReveal>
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
        <dl className="grid grid-cols-2 rounded-md border border-border bg-surface md:hidden">
          <div className="flex flex-col gap-0.5 border-e border-border px-3 py-2.5">
            <dt className="text-xs text-text-3">Owed · {pluralize(counts.owes, 'unit')}</dt>
            <dd>
              <Money
                animated
                piasters={totals.owedPiasters}
                tone="owed"
                className="font-semibold"
              />
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 px-3 py-2.5">
            <dt className="text-xs text-text-3">Credit · {pluralize(counts.credit, 'unit')}</dt>
            <dd>
              <Money
                animated
                piasters={totals.creditPiasters}
                tone="credit"
                className="font-semibold"
              />
            </dd>
          </div>
        </dl>

        {canManageFees && (
          <div className="grid gap-6 *:h-full lg:grid-cols-2">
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
              autoNote={`Auto on the 1st, ${formatCairoTime(nextRun)}`}
              preview={chargePreview(plan, units, chargedUnitIds)}
              hasPlan={plan !== null}
            />
          </div>
        )}

        <div
          className={cx(
            'grid items-start gap-6',
            showPaymentCard && '2xl:grid-cols-[minmax(0,1fr)_380px]',
          )}
        >
          <section className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h2">Unit balances</h2>
              <SegmentedControl
                label="Filter by balance"
                items={STATUS_CHIPS.map((chip) => ({
                  href: link({
                    status: chip.value === 'all' ? null : chip.value,
                    [PAGE_PARAM]: null,
                  }),
                  label: chip.label,
                  count: counts[chip.value],
                  active: query.status === chip.value,
                }))}
              />
            </div>
            {units.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Building2}
                  title="No units yet"
                  body="Add units first. Their balances, charges and payments show up here."
                  action={
                    <ButtonLink href={workspacePath(workspaceId, 'units')} size="sm">
                      Go to Units
                    </ButtonLink>
                  }
                />
              </Card>
            ) : (
              <>
                <div className="hidden md:block">
                  <BalancesTable
                    rows={visible}
                    selectedUnitId={selectedUnitId}
                    sort={{ column: query.sort, direction: query.direction }}
                    sortHref={(column) => {
                      const next = nextSort(column, {
                        sort: query.sort,
                        direction: query.direction,
                      });
                      return link({ sort: next.sort, dir: next.direction });
                    }}
                    recordHref={(unitId) => `${link({ unit: unitId })}#record-payment`}
                    totals={totals}
                    footer={<Pagination page={page} hrefFor={pageHref} noun="units" />}
                  />
                </div>
                <BalancesList
                  rows={visible}
                  statementHref={(unitId) => unitStatementPath(workspaceId, unitId)}
                />
                <Pagination
                  page={page}
                  hrefFor={pageHref}
                  noun="units"
                  className="border-t-0 px-0 md:hidden"
                />
              </>
            )}
          </section>
          {showPaymentCard && (
            <RecordPaymentCard
              key={selectedUnitId ?? 'none'}
              workspaceId={workspaceId}
              units={units}
              defaultUnitId={selectedUnitId}
            />
          )}
        </div>
        {showPaymentCard && (
          <ButtonLink
            href="#record-payment"
            variant="primary"
            icon={Plus}
            className="fixed inset-e-4 bottom-20 z-20 shadow-2 md:hidden"
          >
            Record payment
          </ButtonLink>
        )}
      </PageReveal>
    </PageFeedbackProvider>
  );
}
