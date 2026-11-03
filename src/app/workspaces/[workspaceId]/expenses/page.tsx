import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { formatPiasters, isValidPeriod, periodOf, shiftPeriod } from '@/lib/money';
import { getExpenseSummary, getFundBalance, listExpenses } from '@/server/services/expense';
import { recordExpenseAction } from '@/server/actions/expense';
import { FormShell } from '@/components/form-shell';

type ExpensesPageProps = {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ period?: string }>;
};

const CATEGORY_LABELS = {
  ELECTRICITY: 'Electricity',
  WATER: 'Water',
  GAS: 'Gas',
  CLEANING: 'Cleaning',
  SALARIES: 'Salaries',
  ELEVATOR: 'Elevator',
  MAINTENANCE: 'Maintenance',
  OTHER: 'Other',
} as const;

const SPLIT_LABELS = {
  EQUAL: 'split equally',
  BY_AREA: 'split by area',
  BY_OCCUPANTS: 'split by occupants',
} as const;

export default async function ExpensesPage({ params, searchParams }: ExpensesPageProps) {
  const { workspaceId } = await params;
  const { period: requestedPeriod } = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);

  const period =
    requestedPeriod && isValidPeriod(requestedPeriod) ? requestedPeriod : periodOf(new Date());
  const canManage = can(membership.role, 'expenses:manage');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());

  const [expenses, summary, fund] = await Promise.all([
    listExpenses(workspaceId, period),
    getExpenseSummary(workspaceId, period),
    getFundBalance(workspaceId),
  ]);

  const basePath = `/workspaces/${workspaceId}/expenses`;

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Expenses</h1>
      </div>

      <section className="grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-lg border p-3">
          <p className="text-gray-500">Collected</p>
          <p className="font-semibold">{formatPiasters(fund.collectedPiasters)}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-gray-500">Spent</p>
          <p className="font-semibold">{formatPiasters(fund.spentPiasters)}</p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-gray-500">In the fund</p>
          <p className={`font-semibold ${fund.balancePiasters < 0 ? 'text-red-600' : ''}`}>
            {formatPiasters(fund.balancePiasters)}
          </p>
        </div>
      </section>

      {canManage && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Record an expense</h2>
          <FormShell
            action={recordExpenseAction.bind(null, workspaceId)}
            submitLabel="Record expense"
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                Category
                <select name="category" className="mt-1 block w-full rounded border p-2">
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Amount (EGP)
                <input
                  name="amount"
                  inputMode="decimal"
                  placeholder="1500"
                  className="mt-1 block w-full rounded border p-2"
                />
              </label>
              <label className="block text-sm">
                Date
                <input
                  name="spentOn"
                  type="date"
                  defaultValue={today}
                  className="mt-1 block w-full rounded border p-2"
                />
              </label>
              <label className="block text-sm">
                Who pays
                <select name="splitMethod" className="mt-1 block w-full rounded border p-2">
                  <option value="NONE">Paid from the fund</option>
                  <option value="EQUAL">Split equally on units</option>
                  <option value="BY_AREA">Split by unit area</option>
                  <option value="BY_OCCUPANTS">Split by occupants</option>
                </select>
              </label>
            </div>
            <label className="block text-sm">
              Description
              <input
                name="description"
                placeholder="Water bill for October"
                className="mt-1 block w-full rounded border p-2"
              />
            </label>
          </FormShell>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Link
            href={`${basePath}?period=${shiftPeriod(period, -1)}`}
            className="text-sm underline"
          >
            ← Previous
          </Link>
          <h2 className="font-semibold">{period}</h2>
          <Link href={`${basePath}?period=${shiftPeriod(period, 1)}`} className="text-sm underline">
            Next →
          </Link>
        </div>

        {summary.byCategory.length > 0 && (
          <ul className="space-y-1 text-sm">
            {summary.byCategory.map((row) => (
              <li key={row.category} className="flex justify-between gap-4">
                <span>{CATEGORY_LABELS[row.category]}</span>
                <span>{formatPiasters(row.totalPiasters)}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 border-t pt-1 font-semibold">
              <span>Total</span>
              <span>{formatPiasters(summary.totalPiasters)}</span>
            </li>
          </ul>
        )}

        {expenses.length === 0 ? (
          <p className="text-sm text-gray-500">No expenses this month.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex justify-between gap-4 p-3 text-sm">
                <div>
                  <p>{expense.description}</p>
                  <p className="text-xs text-gray-500">
                    {expense.spentOn.toISOString().slice(0, 10)} ·{' '}
                    {CATEGORY_LABELS[expense.category]}
                    {expense.splitMethod && ` · ${SPLIT_LABELS[expense.splitMethod]}`} · by{' '}
                    {expense.createdBy.name}
                  </p>
                </div>
                <span>{formatPiasters(expense.amountPiasters)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
