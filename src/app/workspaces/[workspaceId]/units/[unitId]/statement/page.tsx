import { PageReveal } from '@/components/motion/page-reveal';
import { ChevronDown, Plus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { loadUnitStatement } from '@/server/statement';
import { DELETED_USER_NAME, getAvatarUrl } from '@/server/services/profile';
import { formatCairoDate, formatList } from '@/lib/format';
import { calculateMonthlyFee, formatEGP } from '@/lib/money';
import { attachmentPath, workspacePath } from '@/lib/paths';
import { MONTHLY_CHARGES_SCHEDULE, nextMonthlyRun } from '@/lib/schedule';
import { withParams } from '@/lib/search-params';
import { describeStatementEntry } from '@/lib/statement-entry';
import {
  buildStatementView,
  parseStatementQuery,
  isCancelled,
  rangeStart,
  STATEMENT_RANGES,
  widerRange,
} from '@/lib/statement';
import { getDictionary, getLocale } from '@/server/i18n';
import { ButtonLink } from '@/components/ui/button';
import { LinkSelect } from '@/components/ui/link-select';
import { Money } from '@/components/ui/money';
import { IsolatedParts } from '@/components/ui/isolated-parts';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { TableFooter } from '@/components/ui/table';
import { SegmentedControl } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { balanceStatus } from '@/lib/balances';
import {
  StatementList,
  StatementTable,
  type StatementRow,
} from '@/components/statement/statement-table';

function summaryTitle(
  kind: 'carried' | 'away' | 'adjustment',
  text: { carriedOver: string; away: string; adjustment: string },
) {
  return kind === 'carried' ? text.carriedOver : kind === 'away' ? text.away : text.adjustment;
}

export default async function StatementPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/units/[unitId]/statement'>) {
  const { workspaceId, unitId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const { unit, entries, residentNames, feePlan, splitUnits, isManager, rechargeable } =
    await loadUnitStatement(workspaceId, unitId, {
      userId: membership.userId,
      role: membership.role,
    });

  const now = new Date();
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.statement;
  const query = parseStatementQuery(search);
  const start = rangeStart(query.range, now);
  const view = buildStatementView(entries, { start, kind: query.kind });
  const since = start ? text.since(formatCairoDate(start, locale)) : text.allTime;
  const basePath = `${workspacePath(workspaceId, 'units')}/${unit.id}/statement`;
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const older = widerRange(query.range);
  const context = { unitId: unit.id, unit, feePlan, splitUnits };

  const rows: StatementRow[] = view.entries.map((entry) => {
    const { title, detail } = entry.summary
      ? { title: summaryTitle(entry.summary, text.entry), detail: null }
      : describeStatementEntry(entry, context, text.entry);
    const isMonthlyFee =
      entry.type === 'CHARGE' && entry.period !== null && entry.reversesId === null;
    const receipt = entry.attachments[0];
    return {
      id: entry.id,
      createdAt: entry.createdAt,
      title,
      detail,
      amountPiasters: entry.amountPiasters,
      balanceAfter: entry.balanceAfter,
      recordedBy: entry.createdBy
        ? { name: entry.createdBy.name, avatarUrl: getAvatarUrl(entry.createdBy) }
        : null,
      receiptHref: receipt ? attachmentPath(workspaceId, receipt.id) : null,
      canAttachReceipt: isManager && entry.type === 'PAYMENT' && !isCancelled(entry) && !receipt,
      cancelled: entry.reversal !== null,
      canCancel: isManager && entry.type === 'PAYMENT' && !isCancelled(entry),
      canCancelCharge: isManager && isMonthlyFee && !isCancelled(entry),
      rechargePeriod:
        isManager && isMonthlyFee && entry.reversal !== null && rechargeable.has(entry.period!)
          ? entry.period
          : null,
      unitId: unit.id,
    };
  });

  const nextFee = feePlan ? calculateMonthlyFee(feePlan, unit) : null;
  const subtitle = (
    <IsolatedParts
      parts={[
        unit.building.name,
        text.floor(unit.floor),
        `${unit.areaSqm} m²`,
        residentNames.length > 0 && formatList(residentNames, locale),
      ]}
    />
  );
  const recordPaymentHref = `${withParams(workspacePath(workspaceId, 'finance'), {}, { unit: unit.id })}#record-payment`;

  return (
    <PageReveal>
      <MobileHeader title={unit.number} backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader
          crumbs={[
            {
              label: text.crumbUnits,
              href: isManager ? workspacePath(workspaceId, 'units') : undefined,
            },
            { label: unit.number },
            { label: text.crumbStatement },
          ]}
          title={text.title(unit.number)}
          description={subtitle}
          actions={
            isManager && (
              <ButtonLink href={recordPaymentHref} variant="primary" icon={Plus}>
                {text.recordPayment}
              </ButtonLink>
            )
          }
        />
      </div>

      <StatStrip
        items={[
          {
            label: text.balance,
            value: <Money animated piasters={view.closingBalance} tone="auto" />,
            meta: dictionary.workspaces.balance[balanceStatus(view.closingBalance)],
          },
          {
            label: text.chargesSince(since),
            value: <Money animated piasters={view.chargesPiasters} />,
            meta: text.chargesMeta(view.monthlyFees, view.sharedBills),
          },
          {
            label: text.paymentsSince(since),
            value: (
              <Money
                animated
                piasters={view.paymentsPiasters}
                tone={view.paymentsPiasters > 0 ? 'credit' : 'neutral'}
              />
            ),
            meta: text.paymentsMeta(view.paymentCount),
          },
          {
            label: text.nextFee,
            value: nextFee === null ? '—' : <Money piasters={nextFee} />,
            meta:
              nextFee === null
                ? text.noPlan
                : text.automatic(
                    formatCairoDate(nextMonthlyRun(MONTHLY_CHARGES_SCHEDULE, now), locale),
                  ),
          },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label={text.dateRange}
          value={query.range}
          className="w-50"
          options={STATEMENT_RANGES.map((range) => ({
            value: range,
            label: text.ranges[range],
            href: link({ range }),
          }))}
        />
        <SegmentedControl
          label={text.entryKind}
          items={[
            { href: link({ kind: null }), label: text.kinds.all, active: query.kind === 'all' },
            {
              href: link({ kind: 'charges' }),
              label: text.kinds.charges,
              active: query.kind === 'charges',
            },
            {
              href: link({ kind: 'payments' }),
              label: text.kinds.payments,
              active: query.kind === 'payments',
            },
          ]}
        />
        <span className="ms-auto hidden text-sm text-text-3 md:inline">{text.newestFirst}</span>
      </div>

      <div className="hidden md:block">
        <StatementTable
          workspaceId={workspaceId}
          unitNumber={unit.number}
          rows={rows}
          deletedName={DELETED_USER_NAME}
          openingLabel={
            start
              ? text.openingOn(formatCairoDate(start, locale), formatEGP(view.openingBalance))
              : text.sinceFirst
          }
          totals={view}
          footer={
            <TableFooter>
              <span>{text.entries(view.inRangeCount, since)}</span>
              {older && view.hasOlder && (
                <ButtonLink href={link({ range: older })} size="sm" scroll={false}>
                  {text.olderEntries}
                  <ChevronDown size={18} strokeWidth={2} aria-hidden />
                </ButtonLink>
              )}
            </TableFooter>
          }
        />
      </div>
      <StatementList workspaceId={workspaceId} unitNumber={unit.number} rows={rows} />
      <p className="text-sm text-text-3">{text.explainer}</p>
    </PageReveal>
  );
}
