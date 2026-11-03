import { ChevronDown, Plus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { loadUnitStatement } from '@/server/statement';
import { DELETED_USER_NAME, getAvatarUrl } from '@/server/services/profile';
import { formatCairoDate } from '@/lib/format';
import { calculateMonthlyFee, formatEGP } from '@/lib/money';
import { workspacePath } from '@/lib/paths';
import { MONTHLY_CHARGES_SCHEDULE, nextMonthlyRun } from '@/lib/schedule';
import { withParams } from '@/lib/search-params';
import { describeStatementEntry } from '@/lib/statement-entry';
import {
  buildStatementView,
  parseStatementQuery,
  RANGE_LABELS,
  rangeStart,
  STATEMENT_RANGES,
  widerRange,
} from '@/lib/statement';
import { pluralize } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { LinkSelect } from '@/components/ui/link-select';
import { Money } from '@/components/ui/money';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { TableFooter } from '@/components/ui/table';
import { SegmentedControl } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { balanceWord } from '@/components/money/balance-pill';
import {
  StatementList,
  StatementTable,
  type StatementRow,
} from '@/components/statement/statement-table';

function attachmentPath(workspaceId: string, attachmentId: string) {
  return `${workspacePath(workspaceId)}/attachments/${attachmentId}`;
}

export default async function StatementPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/units/[unitId]/statement'>) {
  const { workspaceId, unitId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const { unit, entries, residentNames, feePlan, splitUnits, isManager } = await loadUnitStatement(
    workspaceId,
    unitId,
    { userId: membership.userId, role: membership.role },
  );

  const now = new Date();
  const query = parseStatementQuery(search);
  const start = rangeStart(query.range, now);
  const view = buildStatementView(entries, { start, kind: query.kind });
  const since = start ? `since ${formatCairoDate(start)}` : 'all time';
  const basePath = `${workspacePath(workspaceId, 'units')}/${unit.id}/statement`;
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const older = widerRange(query.range);
  const context = { unitId: unit.id, unit, feePlan, splitUnits };

  const rows: StatementRow[] = view.entries.map((entry) => {
    const { title, detail } = describeStatementEntry(entry, context);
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
      canAttachReceipt: isManager && entry.type === 'PAYMENT' && !receipt,
    };
  });

  const nextFee = feePlan ? calculateMonthlyFee(feePlan, unit) : null;
  const subtitle = [
    unit.building.name,
    `floor ${unit.floor}`,
    `${unit.areaSqm} m²`,
    ...(residentNames.length > 0 ? [residentNames.join(', ')] : []),
  ].join(' · ');
  const recordPaymentHref = `${withParams(workspacePath(workspaceId, 'finance'), {}, { unit: unit.id })}#record-payment`;

  return (
    <>
      <MobileHeader title={unit.number} backHref={workspacePath(workspaceId)} />
      <div className="hidden md:block">
        <PageHeader
          crumbs={[
            { label: 'Units', href: isManager ? workspacePath(workspaceId, 'units') : undefined },
            { label: unit.number },
            { label: 'Statement' },
          ]}
          title={`Statement — ${unit.number}`}
          description={subtitle}
          actions={
            isManager && (
              <ButtonLink href={recordPaymentHref} variant="primary" icon={Plus}>
                Record payment
              </ButtonLink>
            )
          }
        />
      </div>

      <StatStrip
        items={[
          {
            label: 'Balance',
            value: <Money piasters={view.closingBalance} tone="auto" />,
            meta: balanceWord(view.closingBalance),
          },
          {
            label: `Charges · ${since}`,
            value: <Money piasters={view.chargesPiasters} />,
            meta: `${pluralize(view.monthlyFees, 'monthly fee')}, ${pluralize(view.sharedBills, 'shared bill')}`,
          },
          {
            label: `Payments · ${since}`,
            value: (
              <Money
                piasters={view.paymentsPiasters}
                tone={view.paymentsPiasters > 0 ? 'credit' : 'neutral'}
              />
            ),
            meta: pluralize(view.paymentCount, 'payment'),
          },
          {
            label: 'Next monthly fee',
            value: nextFee === null ? '—' : <Money piasters={nextFee} />,
            meta:
              nextFee === null
                ? 'No fee plan yet'
                : `${formatCairoDate(nextMonthlyRun(MONTHLY_CHARGES_SCHEDULE, now))} · automatic`,
          },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <LinkSelect
          label="Date range"
          value={query.range}
          className="w-[200px]"
          options={STATEMENT_RANGES.map((range) => ({
            value: range,
            label: RANGE_LABELS[range],
            href: link({ range }),
          }))}
        />
        <SegmentedControl
          label="Entry kind"
          items={[
            { href: link({ kind: null }), label: 'All', active: query.kind === 'all' },
            { href: link({ kind: 'charges' }), label: 'Charges', active: query.kind === 'charges' },
            {
              href: link({ kind: 'payments' }),
              label: 'Payments',
              active: query.kind === 'payments',
            },
          ]}
        />
        <span className="ms-auto hidden text-sm text-text-3 md:inline">
          Newest first · Cairo time
        </span>
      </div>

      <div className="hidden md:block">
        <StatementTable
          workspaceId={workspaceId}
          rows={rows}
          deletedName={DELETED_USER_NAME}
          openingLabel={
            start
              ? `Opening balance on ${formatCairoDate(start)}: ${formatEGP(view.openingBalance)}`
              : 'Since the first entry'
          }
          totals={view}
          footer={
            <TableFooter>
              <span>
                {pluralize(view.inRangeCount, 'entry', 'entries')} {since}
              </span>
              {older && view.hasOlder && (
                <ButtonLink href={link({ range: older })} size="sm" scroll={false}>
                  Older entries
                  <ChevronDown size={16} strokeWidth={1.75} aria-hidden />
                </ButtonLink>
              )}
            </TableFooter>
          }
        />
      </div>
      <StatementList rows={rows} />
      <p className="text-sm text-text-3">
        Charges add to the balance and payments reduce it. A balance below zero is credit and is
        used by the next charge.
      </p>
    </>
  );
}
