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
import { getDictionary, getLocale } from '@/server/i18n';
import { ButtonLink } from '@/components/ui/button';
import { HeaderAction } from '@/components/ui/header-action';
import { SplitLayout } from '@/components/ui/split-layout';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Money } from '@/components/ui/money';
import { PageFeedbackAlert, PageFeedbackProvider } from '@/components/ui/page-feedback';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM } from '@/lib/pagination';
import { SegmentedControl } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { BalancesList, BalancesTable } from '@/components/finance/balances-table';
import { FeePlanCard } from '@/components/finance/fee-plan-card';
import { GenerateChargesCard } from '@/components/finance/generate-charges-card';
import { RecordPaymentCard } from '@/components/finance/record-payment-card';

const STATUS_CHIPS = ['all', 'owes', 'paid', 'credit'] as const;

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

  const [plan, units, chargedUnitIds, dictionary, locale] = await Promise.all([
    getFeePlan(workspaceId),
    listUnitBalanceDetails(workspaceId),
    listChargedUnitIds(workspaceId, period),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.finance;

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
        <MobileHeader
          title={text.mobileTitle}
          backHref={workspacePath(workspaceId)}
          action={
            showPaymentCard && (
              <HeaderAction href="#record-payment" icon={Plus}>
                {text.recordPayment}
              </HeaderAction>
            )
          }
        />
        <div className="hidden md:block">
          <PageHeader
            title={text.title}
            description={text.description}
            actions={
              <ButtonLink href={`${basePath}/balances.csv`} icon={Download} prefetch={false}>
                {text.exportBalances}
              </ButtonLink>
            }
          />
        </div>
        <PageFeedbackAlert />
        <dl className="grid grid-cols-2 rounded-md border border-border bg-surface md:hidden">
          <div className="flex flex-col gap-0.5 border-e border-border px-3 py-2.5">
            <dt className="text-xs text-text-3">{text.owedCount(counts.owes)}</dt>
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
            <dt className="text-xs text-text-3">{text.creditCount(counts.credit)}</dt>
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
              lastChanged={plan ? formatCairoDate(plan.updatedAt, locale) : null}
              units={units}
            />
            <GenerateChargesCard
              workspaceId={workspaceId}
              period={period}
              currentPeriod={currentPeriod}
              autoNote={text.autoNote(formatCairoTime(nextRun, locale))}
              preview={chargePreview(plan, units, chargedUnitIds)}
              hasPlan={plan !== null}
            />
          </div>
        )}

        <SplitLayout
          sideBySideFrom="2xl"
          heading={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-h2">{text.unitBalances}</h2>
              <SegmentedControl
                label={text.filterByBalance}
                items={STATUS_CHIPS.map((chip) => ({
                  href: link({
                    status: chip === 'all' ? null : chip,
                    [PAGE_PARAM]: null,
                  }),
                  label: text.statusChips[chip],
                  count: counts[chip],
                  active: query.status === chip,
                }))}
              />
            </div>
          }
          aside={
            showPaymentCard && (
              <RecordPaymentCard
                key={selectedUnitId ?? 'none'}
                workspaceId={workspaceId}
                units={units}
                defaultUnitId={selectedUnitId}
              />
            )
          }
        >
          <section aria-label={text.unitBalances} className="flex min-w-0 flex-col">
            {units.length === 0 ? (
              <Card>
                <EmptyState
                  icon={Building2}
                  title={text.noUnitsTitle}
                  body={text.noUnitsBody}
                  action={
                    <ButtonLink href={workspacePath(workspaceId, 'units')} size="sm">
                      {text.goToUnits}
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
                    statementHref={(unitId) => unitStatementPath(workspaceId, unitId)}
                    totals={totals}
                    footer={<Pagination page={page} hrefFor={pageHref} noun={text.noun} />}
                  />
                </div>
                <BalancesList
                  rows={visible}
                  statementHref={(unitId) => unitStatementPath(workspaceId, unitId)}
                />
                <Pagination page={page} hrefFor={pageHref} noun={text.noun} placement="list" />
              </>
            )}
          </section>
        </SplitLayout>
      </PageReveal>
    </PageFeedbackProvider>
  );
}
