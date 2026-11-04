import { Activity, Calendar, Megaphone, Plus, Receipt, UserPlus, Vote } from 'lucide-react';
import type { MemberRole } from '@/generated/prisma/client';
import type { loadManagerDashboard } from '@/server/dashboard';
import { can } from '@/lib/permissions';
import { formatCairoDayMonth, formatCairoTime, formatPeriodMonth } from '@/lib/format';
import { formatEGP } from '@/lib/money';
import { recordExpensePath, unitStatementPath, workspacePath } from '@/lib/paths';
import { nextMonthlyRun, PAYMENT_REMINDERS_SCHEDULE } from '@/lib/schedule';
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

function spentChangeNote(change: number, previousMonth: string) {
  if (change === 0) {
    return `Same as ${previousMonth}`;
  }
  const direction = change > 0 ? 'more' : 'less';
  return `${formatEGP(Math.abs(change))} ${direction} than ${previousMonth}`;
}

function quickLinksFor(workspaceId: string, role: MemberRole): QuickLink[] {
  const links: (QuickLink & { allowed: boolean })[] = [
    {
      label: 'Generate monthly charges',
      href: `${workspacePath(workspaceId, 'finance')}#generate`,
      icon: Calendar,
      allowed: can(role, 'fees:manage'),
    },
    {
      label: 'Invite a member',
      href: `${workspacePath(workspaceId, 'members')}?dialog=invite`,
      icon: UserPlus,
      allowed: can(role, 'members:invite'),
    },
    {
      label: 'New announcement',
      href: `${workspacePath(workspaceId, 'announcements')}#new`,
      icon: Megaphone,
      flip: true,
      allowed: can(role, 'announcements:manage'),
    },
    {
      label: 'Start a poll',
      href: `${workspacePath(workspaceId, 'polls')}?new=1`,
      icon: Vote,
      allowed: can(role, 'polls:manage'),
    },
    {
      label: 'Activity log',
      href: workspacePath(workspaceId, 'audit'),
      icon: Activity,
      allowed: can(role, 'audit:view'),
    },
  ];
  return links.filter((link) => link.allowed);
}

export function ManagerDashboard({ workspaceId, role, data, now }: ManagerDashboardProps) {
  const month = formatPeriodMonth(data.period);
  const previousMonth = formatPeriodMonth(data.previousPeriod);
  const nextReminder = nextMonthlyRun(PAYMENT_REMINDERS_SCHEDULE, now);

  return (
    <>
      <div className="flex flex-wrap gap-2 md:hidden">
        <ButtonLink href={recordExpensePath(workspaceId)} icon={Receipt} className="flex-1">
          Record expense
        </ButtonLink>
        <ButtonLink
          href={`${workspacePath(workspaceId, 'finance')}#record-payment`}
          variant="primary"
          className="flex-1"
        >
          Record payment
        </ButtonLink>
      </div>
      <StatStrip
        items={[
          {
            label: 'Fund balance',
            value: <Money animated piasters={data.fund.balancePiasters} />,
            meta: `After ${previousMonth} expenses`,
          },
          {
            label: 'Owed by units',
            value: (
              <Money
                animated
                piasters={data.owedPiasters}
                tone={data.owedPiasters > 0 ? 'owed' : 'neutral'}
              />
            ),
            meta: `${data.owingCount} of ${data.unitCount} units · incl. ${month}`,
          },
          {
            label: `Expenses · ${month}`,
            value: <Money animated piasters={data.summary.totalPiasters} />,
            meta: spentChangeNote(data.spentChange, previousMonth),
          },
          {
            label: `Collected · ${month}`,
            value: <Money animated piasters={data.collected.collectedPiasters} />,
            meta: `From ${data.collected.payments} payment${data.collected.payments === 1 ? '' : 's'}`,
          },
        ]}
      />
      <div className="grid gap-6 *:h-full *:card-lift lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ExpenseCategoriesCard
          title={`${month} expenses by category`}
          categories={data.summary.byCategory}
          totalPiasters={data.summary.totalPiasters}
          allHref={workspacePath(workspaceId, 'expenses')}
        />
        <OwingUnitsCard
          units={data.owing}
          allHref={workspacePath(workspaceId, 'finance')}
          statementHref={(unitId) => unitStatementPath(workspaceId, unitId)}
          reminderNote={`Reminders go out automatically on ${formatCairoDayMonth(nextReminder)} at ${formatCairoTime(nextReminder)}.`}
        />
      </div>
      <div className="grid gap-6 *:h-full *:card-lift lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <PinnedAnnouncementsCard
          announcements={data.pinned}
          allHref={workspacePath(workspaceId, 'announcements')}
        />
        <QuickLinksCard links={quickLinksFor(workspaceId, role)} />
      </div>
    </>
  );
}

export function ManagerActions({ workspaceId }: { workspaceId: string }) {
  return (
    <>
      <ButtonLink href={recordExpensePath(workspaceId)} icon={Receipt}>
        Record expense
      </ButtonLink>
      <ButtonLink
        href={`${workspacePath(workspaceId, 'finance')}#record-payment`}
        variant="primary"
        icon={Plus}
      >
        Record payment
      </ButtonLink>
    </>
  );
}
