import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { Paperclip } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatCairoDateTime } from '@/lib/format';
import { formatAmount, formatEGP } from '@/lib/money';
import type { Dictionary } from '@/lib/i18n';
import { chargeAgainAction, voidChargeAction, voidPaymentAction } from '@/server/actions/ledger';
import { ChargeAgainButton } from './charge-again-button';
import { CancelEntryButton } from '@/components/money/cancel-entry-button';
import { Money } from '@/components/ui/money';
import { Pill } from '@/components/ui/pill';
import { Table, TableWrap, Td, Th, TotalRow } from '@/components/ui/table';
import { balanceTextClass } from '@/components/money/balance-pill';
import { AttachReceiptButton } from './attach-receipt-button';
import { RecordedBy } from './recorded-by';
import { getDictionary, getLocale } from '@/server/i18n';

export type StatementRow = {
  id: string;
  createdAt: Date;
  title: string;
  detail: string | null;
  amountPiasters: number;
  balanceAfter: number;
  recordedBy: { name: string; avatarUrl: string | null } | null;
  receiptHref: string | null;
  canAttachReceipt: boolean;
  /** Only the original gets marked; the reversal already says what it is. */
  cancelled: boolean;
  canCancel: boolean;
  canCancelCharge: boolean;
  /** A cancelled monthly fee with nothing charged in its place: this month can be charged again. */
  rechargePeriod: string | null;
  unitId: string;
};

type StatementTableProps = {
  workspaceId: string;
  unitNumber: string;
  rows: StatementRow[];
  deletedName: string;
  openingLabel: string;
  totals: { columnCharges: number; columnPayments: number; closingBalance: number };
  footer: ReactNode;
};

const EMPTY = <span className="text-text-3">—</span>;

type CancelText = Dictionary['finance']['cancel'];

function RowTitle({ row, text }: { row: StatementRow; text: CancelText }) {
  return (
    <p className="flex flex-wrap items-center gap-2 font-medium">
      {/* Notes and bill names are typed by people, in either language: isolate them. */}
      <bdi className={cx(row.cancelled && 'text-text-3 line-through')}>{row.title}</bdi>
      {row.cancelled && <Pill tone="neutral">{text.cancelled}</Pill>}
    </p>
  );
}

function CancelPayment({
  row,
  workspaceId,
  unitNumber,
  text,
}: {
  row: StatementRow;
  workspaceId: string;
  unitNumber: string;
  text: CancelText;
}) {
  if (row.canCancel) {
    return (
      <CancelEntryButton
        action={voidPaymentAction.bind(null, workspaceId, row.id)}
        label={text.paymentButton}
        title={text.paymentTitle}
        body={text.paymentBody(formatEGP(-row.amountPiasters), unitNumber)}
      />
    );
  }
  if (row.canCancelCharge) {
    return (
      <CancelEntryButton
        action={voidChargeAction.bind(null, workspaceId, row.id)}
        label={text.paymentButton}
        title={text.chargeTitle}
        body={text.chargeBody(formatEGP(row.amountPiasters), unitNumber)}
      />
    );
  }
  if (row.rechargePeriod) {
    return (
      <ChargeAgainButton
        action={chargeAgainAction.bind(null, workspaceId, row.unitId)}
        period={row.rechargePeriod}
        unitNumber={unitNumber}
      />
    );
  }
  return null;
}

function DescriptionCell({
  row,
  workspaceId,
  unitNumber,
  receiptLabel,
  cancelText,
}: {
  row: StatementRow;
  workspaceId: string;
  unitNumber: string;
  receiptLabel: string;
  cancelText: CancelText;
}) {
  return (
    <div className="flex flex-col items-start">
      <RowTitle row={row} text={cancelText} />
      {row.detail && (
        <p className="text-xs text-text-3">
          <bdi>{row.detail}</bdi>
        </p>
      )}
      <CancelPayment
        row={row}
        workspaceId={workspaceId}
        unitNumber={unitNumber}
        text={cancelText}
      />
      {row.receiptHref && (
        <Link
          href={row.receiptHref}
          target="_blank"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent-text no-underline hover:underline"
        >
          <Paperclip size={14} strokeWidth={2} aria-hidden />
          {receiptLabel}
        </Link>
      )}
      {row.canAttachReceipt && (
        <AttachReceiptButton workspaceId={workspaceId} ledgerEntryId={row.id} />
      )}
    </div>
  );
}

export async function StatementTable({
  workspaceId,
  unitNumber,
  rows,
  deletedName,
  openingLabel,
  totals,
  footer,
}: StatementTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.statement;
  return (
    <TableWrap footer={footer}>
      <Table>
        <thead>
          <tr>
            <Th>{text.table.date}</Th>
            <Th>{text.table.description}</Th>
            <Th>{text.table.recordedBy}</Th>
            <Th numeric>{text.table.charge}</Th>
            <Th numeric>{text.table.payment}</Th>
            <Th numeric>{text.table.balance}</Th>
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {rows.map((row) => (
              <MotionTr key={row.id}>
                <Td className="whitespace-nowrap">{formatCairoDateTime(row.createdAt, locale)}</Td>
                <Td>
                  <DescriptionCell
                    row={row}
                    workspaceId={workspaceId}
                    unitNumber={unitNumber}
                    receiptLabel={text.table.receipt}
                    cancelText={dictionary.finance.cancel}
                  />
                </Td>
                <Td>
                  <RecordedBy
                    user={row.recordedBy}
                    deletedName={deletedName}
                    systemName={text.system}
                    deletedLabel={dictionary.common.deletedUser}
                  />
                </Td>
                <Td numeric>{row.amountPiasters > 0 ? formatAmount(row.amountPiasters) : EMPTY}</Td>
                <Td numeric className="text-success-text">
                  {row.amountPiasters < 0 ? formatAmount(-row.amountPiasters) : EMPTY}
                </Td>
                <Td numeric className={balanceTextClass(row.balanceAfter)}>
                  {formatAmount(Math.abs(row.balanceAfter))}
                </Td>
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
        <TotalRow>
          <Td colSpan={3}>{openingLabel}</Td>
          <Td numeric>{formatAmount(totals.columnCharges)}</Td>
          <Td numeric className="text-success-text">
            {formatAmount(totals.columnPayments)}
          </Td>
          <Td numeric className={balanceTextClass(totals.closingBalance)}>
            {formatAmount(Math.abs(totals.closingBalance))}
          </Td>
        </TotalRow>
      </Table>
    </TableWrap>
  );
}

export async function StatementList({
  workspaceId,
  unitNumber,
  rows,
}: {
  workspaceId: string;
  unitNumber: string;
  rows: StatementRow[];
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const cancelText = dictionary.finance.cancel;
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((row) => (
        <li key={row.id} className="flex gap-3 border-b border-border px-4 py-3 last:border-b-0">
          <div className="flex min-w-0 flex-1 flex-col items-start">
            <RowTitle row={row} text={cancelText} />
            <p className="text-xs text-text-3">
              {row.detail ? <bdi>{row.detail}</bdi> : formatCairoDateTime(row.createdAt, locale)}
            </p>
            <CancelPayment
              row={row}
              workspaceId={workspaceId}
              unitNumber={unitNumber}
              text={cancelText}
            />
          </div>
          <div className="text-end text-sm tabular-nums">
            <p className={cx(row.amountPiasters < 0 && 'text-success-text')}>
              {row.amountPiasters < 0 ? '−' : '+'}
              {formatAmount(Math.abs(row.amountPiasters))}
            </p>
            <p className="text-xs text-text-3">
              <Money piasters={row.balanceAfter} currency={false} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
