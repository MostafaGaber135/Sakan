import { Activity, Calendar, Megaphone, Plus, Receipt, UserPlus, Vote } from 'lucide-react';
import type { MemberRole } from '@/generated/prisma/client';
import type { loadManagerDashboard } from '@/server/dashboard';
import { can } from '@/lib/permissions';
import { formatCairoDayMonth, formatCairoTime, formatPeriodMonth } from '@/lib/format';
import { formatEGP } from '@/lib/money';
import { recordExpensePath, unitStatementPath, workspacePath } from '@/lib/paths';
import { nextMonthlyRun, PAYMENT_REMINDERS_SCHEDULE } from '@/lib/schedule';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
import { ButtonLink } from '@/components/ui/button';
import { Money } from '@/components/ui/money';
import { StatStrip } from '@/components/ui/stat-strip';
import { ExpenseCategoriesCard } from './expense-categories-card';
import { OwingUnitsCard } from './owing-units-card';
import { PinnedAnnouncementsCard } from './pinned-announcements-card';
import { QuickLinksCard, type QuickLink } from './quick-links-card';

type ManagerDashboardData = Awaited<ReturnType<typeof loadManagerDashboard>>;

type ManagerDashboardProps = {
  workspaceId: string;
  role: MemberRole;
  data: ManagerDashboardData;
  now: Date;
};

type Text = Dictionary['dashboard'];

function spentChangeNote(change: number, previousMonth: string, text: Text) {
  if (change === 0) {
    return text.sameAs(previousMonth);
  }
  const amount = formatEGP(Math.abs(change));
  return change > 0 ? text.moreThan(amount, previousMonth) : text.lessThan(amount, previousMonth);
}

function quickLinksFor(workspaceId: string, role: MemberRole, text: Text['links']): QuickLink[] {
  const links: (QuickLink & { allowed: boolean })[] = [
    {
      label: text.generateCharges,
      href: `${workspacePath(workspaceId, 'finance')}#generate`,
      icon: Calendar,
      allowed: can(role, 'fees:manage'),
    },
    {
      label: text.invite,
      href: `${workspacePath(workspaceId, 'members')}?dialog=invite`,
      icon: UserPlus,
      allowed: can(role, 'members:invite'),
    },
    {
      label: text.newAnnouncement,
      href: `${workspacePath(workspaceId, 'announcements')}#new`,
      icon: Megaphone,
      flip: true,
      allowed: can(role, 'announcements:manage'),
    },
    {
      label: text.startPoll,
      href: `${workspacePath(workspaceId, 'polls')}?new=1`,
      icon: Vote,
      allowed: can(role, 'polls:manage'),
    },
    {
      label: text.activity,
      href: workspacePath(workspaceId, 'audit'),
      icon: Activity,
      allowed: can(role, 'audit:view'),
    },
  ];
  return links.filter((link) => link.allowed);
}

export async function ManagerDashboard({ workspaceId, role, data, now }: ManagerDashboardProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.dashboard;
  const month = formatPeriodMonth(data.period, locale);
  const previousMonth = formatPeriodMonth(data.previousPeriod, locale);
  const nextReminder = nextMonthlyRun(PAYMENT_REMINDERS_SCHEDULE, now);

  return (
    <>
      <div className="flex flex-wrap gap-2 md:hidden">
        <ButtonLink href={recordExpensePath(workspaceId)} icon={Receipt} className="flex-1">
          {text.recordExpense}
        </ButtonLink>
        <ButtonLink
          href={`${workspacePath(workspaceId, 'finance')}#record-payment`}
          variant="primary"
          className="flex-1"
        >
          {text.recordPayment}
        </ButtonLink>
      </div>
      <StatStrip
        items={[
          {
            label: text.fundBalance,
            value: <Money animated piasters={data.fund.balancePiasters} />,
            meta: text.fundAsOf(formatCairoDayMonth(now, locale)),
          },
          {
            label: text.owedByUnits,
            value: (
              <Money
                animated
                piasters={data.owedPiasters}
                tone={data.owedPiasters > 0 ? 'owed' : 'neutral'}
              />
            ),
            meta: text.owingMeta(data.owingCount, data.unitCount, month),
          },
          {
            label: text.expensesIn(month),
            value: <Money animated piasters={data.summary.totalPiasters} />,
            meta: spentChangeNote(data.spentChange, previousMonth, text),
          },
          {
            label: text.collectedIn(month),
            value: <Money animated piasters={data.collected.collectedPiasters} />,
            meta: text.fromPayments(data.collected.payments),
          },
        ]}
      />
      <div className="grid gap-6 *:h-full *:card-lift lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ExpenseCategoriesCard
          title={text.expensesByCategory(month)}
          categories={data.summary.byCategory}
          totalPiasters={data.summary.totalPiasters}
          allHref={workspacePath(workspaceId, 'expenses')}
        />
        <OwingUnitsCard
          units={data.owing}
          allHref={workspacePath(workspaceId, 'finance')}
          statementHref={(unitId) => unitStatementPath(workspaceId, unitId)}
          reminderNote={text.remindersOn(
            formatCairoDayMonth(nextReminder, locale),
            formatCairoTime(nextReminder, locale),
          )}
        />
      </div>
      <div className="grid gap-6 *:h-full *:card-lift lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <PinnedAnnouncementsCard
          announcements={data.pinned}
          allHref={workspacePath(workspaceId, 'announcements')}
        />
        <QuickLinksCard links={quickLinksFor(workspaceId, role, text.links)} />
      </div>
    </>
  );
}

export async function ManagerActions({ workspaceId }: { workspaceId: string }) {
  const text = (await getDictionary()).dashboard;
  return (
    <>
      <ButtonLink href={recordExpensePath(workspaceId)} icon={Receipt}>
        {text.recordExpense}
      </ButtonLink>
      <ButtonLink
        href={`${workspacePath(workspaceId, 'finance')}#record-payment`}
        variant="primary"
        icon={Plus}
      >
        {text.recordPayment}
      </ButtonLink>
    </>
  );
}
