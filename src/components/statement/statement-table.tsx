import Link from 'next/link';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { ReactNode } from 'react';
import { Paperclip } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatCairoDateTime } from '@/lib/format';
import { formatAmount } from '@/lib/money';
import { Money } from '@/components/ui/money';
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
};

type StatementTableProps = {
  workspaceId: string;
  rows: StatementRow[];
  deletedName: string;
  openingLabel: string;
  totals: { chargesPiasters: number; paymentsPiasters: number; closingBalance: number };
  footer: ReactNode;
};

const EMPTY = <span className="text-text-3">—</span>;

function DescriptionCell({
  row,
  workspaceId,
  receiptLabel,
}: {
  row: StatementRow;
  workspaceId: string;
  receiptLabel: string;
}) {
  return (
    <div>
      <p className="font-medium">{row.title}</p>
      {row.detail && <p className="text-xs text-text-3">{row.detail}</p>}
      {row.receiptHref && (
        <Link
          href={row.receiptHref}
          target="_blank"
          className="inline-flex items-center gap-1 text-xs font-medium text-accent-text no-underline hover:underline"
        >
          <Paperclip size={12} strokeWidth={1.75} aria-hidden />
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
  rows,
  deletedName,
  openingLabel,
  totals,
  footer,
}: StatementTableProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.statement;
  return (
    <TableWrap>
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
                    receiptLabel={text.table.receipt}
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
          <Td numeric>{formatAmount(totals.chargesPiasters)}</Td>
          <Td numeric className="text-success-text">
            {formatAmount(totals.paymentsPiasters)}
          </Td>
          <Td numeric className={balanceTextClass(totals.closingBalance)}>
            {formatAmount(Math.abs(totals.closingBalance))}
          </Td>
        </TotalRow>
      </Table>
      {footer}
    </TableWrap>
  );
}

export async function StatementList({ rows }: { rows: StatementRow[] }) {
  const locale = await getLocale();
  return (
    <ul className="-mx-4 border-y border-border bg-surface md:hidden">
      {rows.map((row) => (
        <li key={row.id} className="flex gap-3 border-b border-border px-4 py-3 last:border-b-0">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{row.title}</p>
            <p className="text-xs text-text-3">
              {row.detail ?? formatCairoDateTime(row.createdAt, locale)}
            </p>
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
