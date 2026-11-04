import { PageReveal } from '@/components/motion/page-reveal';
import { Plus, Receipt } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import {
  getExpenseSummary,
  getFundBalance,
  listExpenses,
  listSplitUnits,
} from '@/server/services/expense';
import { can } from '@/lib/permissions';
import { cairoToday } from '@/lib/dates';
import { categoryRows, expenseTotals, parseExpenseQuery, sortExpenses } from '@/lib/expenses';
import { formatCairoDate, formatPeriod, formatPeriodMonth } from '@/lib/format';
import { isValidPeriod, periodOf } from '@/lib/money';
import { workspacePath } from '@/lib/paths';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { pluralize } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Money } from '@/components/ui/money';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { MobileHeader } from '@/components/shell/mobile-header';
import { CategoryCard } from '@/components/expenses/category-card';
import { ExpensesTable } from '@/components/expenses/expenses-table';
import { MonthSwitcher } from '@/components/expenses/month-switcher';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { RecordExpenseDialog } from '@/components/expenses/record-expense-dialog';
import { DIALOG_PARAM, RECORD_EXPENSE_DIALOG } from '@/lib/dialogs';

export default async function ExpensesPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/expenses'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'expenses:manage');

  const now = new Date();
  const currentPeriod = periodOf(now);
  const requested = firstParam(search, 'period');
  const period = requested && isValidPeriod(requested) ? requested : currentPeriod;

  const [expenses, summary, fund, splitUnits] = await Promise.all([
    listExpenses(workspaceId, period),
    getExpenseSummary(workspaceId, period),
    getFundBalance(workspaceId),
    canManage ? listSplitUnits(workspaceId) : Promise.resolve([]),
  ]);

  const query = parseExpenseQuery(search);
  const expensePage = paginate(
    sortExpenses(expenses, query),
    parsePage(firstParam(search, PAGE_PARAM)),
  );
  const totals = expenseTotals(expenses);
  const month = formatPeriodMonth(period);
  const basePath = workspacePath(workspaceId, 'expenses');
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const recordHref = link({ [DIALOG_PARAM]: RECORD_EXPENSE_DIALOG });

  return (
    <PageReveal>
      <MobileHeader
        title="Expenses"
        backHref={workspacePath(workspaceId)}
        action={
          canManage && (
            <ButtonLink
              href={recordHref}
              variant="ghost"
              iconOnly
              icon={Plus}
              aria-label="Record expense"
            />
          )
        }
      />
      <div className="hidden md:block">
        <PageHeader
          title="Expenses"
          description="Every resident can see where the money went. Split bills appear on each unit's statement."
          actions={
            <>
              <MonthSwitcher period={period} current={currentPeriod} />
              {canManage && (
                <ButtonLink href={recordHref} variant="primary" icon={Plus} scroll={false}>
                  Record expense
                </ButtonLink>
              )}
            </>
          }
        />
      </div>
      <div className="md:hidden">
        <MonthSwitcher period={period} current={currentPeriod} />
      </div>

      <StatStrip
        items={[
          {
            label: 'Fund balance',
            value: <Money animated piasters={fund.balancePiasters} />,
            meta: `Today, ${formatCairoDate(now)}`,
          },
          {
            label: `Spent in ${month}`,
            value: <Money animated piasters={totals.totalPiasters} />,
            meta: pluralize(totals.count, 'expense'),
          },
          {
            label: 'Paid from the fund',
            value: <Money animated piasters={totals.fundOnlyPiasters} />,
            meta: 'No split',
          },
          {
            label: 'Billed to units',
            value: <Money animated piasters={totals.sharedPiasters} />,
            meta: pluralize(totals.sharedCount, 'shared bill'),
          },
        ]}
      />

      {expenses.length === 0 ? (
        <Card>
          <EmptyState
            icon={Receipt}
            title={`No expenses in ${formatPeriod(period)}`}
            body={
              canManage
                ? "Use Record expense at the top to add a bill. It shows here and on each unit's statement."
                : 'Bills recorded by the building management will show here.'
            }
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col">
            <ExpensesTable
              rows={expensePage.items}
              sort={{ column: query.sort, direction: query.direction }}
              sortHref={(column) => {
                const next = nextSort(column, { sort: query.sort, direction: query.direction });
                return link({ sort: next.sort, dir: next.direction, [PAGE_PARAM]: null });
              }}
              totalLabel={`${pluralize(totals.count, 'expense')} in ${formatPeriod(period)}`}
              totalPiasters={totals.totalPiasters}
            />
            <Pagination
              page={expensePage}
              hrefFor={(number) => link({ [PAGE_PARAM]: String(number) })}
              noun="expenses"
              className="border-t-0 px-0"
            />
          </div>
          <CategoryCard rows={categoryRows(summary.byCategory)} />
        </div>
      )}

      {canManage && (
        <RecordExpenseDialog workspaceId={workspaceId} units={splitUnits} today={cairoToday()} />
      )}
    </PageReveal>
  );
}
