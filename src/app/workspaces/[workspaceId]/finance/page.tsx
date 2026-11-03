import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { formatPiasters, periodOf, toAmountInput } from '@/lib/money';
import { getFeePlan, listUnitBalances } from '@/server/services/ledger';
import {
  generateChargesAction,
  recordPaymentAction,
  setFeePlanAction,
} from '@/server/actions/ledger';
import { FormShell } from '@/components/form-shell';

type FinancePageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function FinancePage({ params }: FinancePageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const canManageFees = can(membership.role, 'fees:manage');
  const canRecordPayments = can(membership.role, 'payments:record');
  if (!canManageFees && !canRecordPayments) {
    notFound();
  }

  const [plan, balances] = await Promise.all([
    getFeePlan(workspaceId),
    listUnitBalances(workspaceId),
  ]);

  const totalOwed = balances.reduce(
    (sum, unit) => (unit.balance > 0 ? sum + unit.balance : sum),
    0,
  );

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Finance</h1>
      </div>

      {canManageFees && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Fee plan</h2>
          <FormShell
            action={setFeePlanAction.bind(null, workspaceId)}
            submitLabel="Save fee plan"
            resetOnSuccess={false}
          >
            <label className="block text-sm">
              Method
              <select
                name="method"
                defaultValue={plan?.method ?? 'FIXED'}
                className="mt-1 block w-full rounded border p-2"
              >
                <option value="FIXED">Same amount for every unit</option>
                <option value="BY_AREA">Price per square meter</option>
              </select>
            </label>
            <label className="block text-sm">
              Amount (EGP per unit, or per m²)
              <input
                name="amount"
                inputMode="decimal"
                defaultValue={plan ? toAmountInput(plan.amountPiasters) : ''}
                placeholder="350"
                className="mt-1 block w-full rounded border p-2"
              />
            </label>
          </FormShell>
        </section>
      )}

      {canManageFees && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Monthly charges</h2>
          {plan ? (
            <FormShell
              action={generateChargesAction.bind(null, workspaceId)}
              submitLabel="Generate charges"
              resetOnSuccess={false}
            >
              <label className="block text-sm">
                Month
                <input
                  name="period"
                  type="month"
                  defaultValue={periodOf(new Date())}
                  className="mt-1 block w-full rounded border p-2"
                />
              </label>
            </FormShell>
          ) : (
            <p className="text-sm text-gray-500">Save a fee plan first.</p>
          )}
        </section>
      )}

      {canRecordPayments && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Record a payment</h2>
          {balances.length === 0 ? (
            <p className="text-sm text-gray-500">Add units first.</p>
          ) : (
            <FormShell
              action={recordPaymentAction.bind(null, workspaceId)}
              submitLabel="Record payment"
            >
              <label className="block text-sm">
                Unit
                <select name="unitId" className="mt-1 block w-full rounded border p-2">
                  {balances.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.building.name} · Unit {unit.number}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Amount (EGP)
                <input
                  name="amount"
                  inputMode="decimal"
                  placeholder="350"
                  className="mt-1 block w-full rounded border p-2"
                />
              </label>
              <label className="block text-sm">
                Note (optional)
                <input
                  name="description"
                  placeholder="Cash, InstaPay..."
                  className="mt-1 block w-full rounded border p-2"
                />
              </label>
            </FormShell>
          )}
        </section>
      )}

      <section className="space-y-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Balances</h2>
          <p className="text-sm text-gray-500">Total owed: {formatPiasters(totalOwed)}</p>
        </div>
        <ul className="divide-y rounded-lg border">
          {balances.map((unit) => (
            <li key={unit.id} className="flex justify-between gap-4 p-3 text-sm">
              <Link
                href={`/workspaces/${workspaceId}/units/${unit.id}/statement`}
                className="underline"
              >
                {unit.building.name} · Unit {unit.number}
              </Link>
              <span className={unit.balance > 0 ? 'text-red-600' : 'text-green-700'}>
                {formatPiasters(unit.balance)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
