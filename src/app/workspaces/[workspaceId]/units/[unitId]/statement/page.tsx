import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { formatPiasters } from '@/lib/money';
import { getUnit } from '@/server/services/unit';
import { isActiveResident } from '@/server/services/resident';
import { getUnitStatement } from '@/server/services/ledger';

type StatementPageProps = {
  params: Promise<{ workspaceId: string; unitId: string }>;
};

const TYPE_LABELS = {
  CHARGE: 'Charge',
  PAYMENT: 'Payment',
  ADJUSTMENT: 'Adjustment',
} as const;

export default async function StatementPage({ params }: StatementPageProps) {
  const { workspaceId, unitId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const unit = await getUnit(workspaceId, unitId);
  if (!unit) {
    notFound();
  }

  const canSeeAnyUnit = can(membership.role, 'payments:record');
  if (!canSeeAnyUnit && !(await isActiveResident(unit.id, membership.userId))) {
    notFound();
  }

  const statement = await getUnitStatement(workspaceId, unit.id);
  const balance = statement.at(-1)?.balanceAfter ?? 0;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">
          {unit.building.name} · Unit {unit.number}
        </h1>
        <p className={balance > 0 ? 'text-red-600' : 'text-green-700'}>
          {balance > 0 ? 'Owes ' : balance < 0 ? 'Credit ' : 'Settled '}
          {formatPiasters(Math.abs(balance))}
        </p>
      </div>

      {statement.length === 0 ? (
        <p className="text-sm text-gray-500">No entries yet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-gray-500">
              <th className="py-2">Date</th>
              <th>Description</th>
              <th className="text-right">Amount</th>
              <th className="text-right">Balance</th>
            </tr>
          </thead>
          <tbody>
            {statement.map((entry) => (
              <tr key={entry.id} className="border-b">
                <td className="py-2">
                  {entry.createdAt.toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo' })}
                </td>
                <td>
                  <p>{entry.description}</p>
                  <p className="text-xs text-gray-500">
                    {TYPE_LABELS[entry.type]} · by {entry.createdBy.name}
                  </p>
                </td>
                <td className="text-right">{formatPiasters(entry.amountPiasters)}</td>
                <td className="text-right">{formatPiasters(entry.balanceAfter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}