import { PageReveal } from '@/components/motion/page-reveal';
import { requireMember } from '@/server/auth/permissions';
import { loadManagerDashboard, loadResidentHome, loadStaffHome } from '@/server/dashboard';
import { formatCairoLongDate, greetingFor } from '@/lib/format';
import { PageHeader } from '@/components/ui/page-header';
import { getDictionary, getLocale } from '@/server/i18n';
import { ManagerActions, ManagerDashboard } from '@/components/dashboard/manager-dashboard';
import { ResidentHome } from '@/components/dashboard/resident-home';
import { StaffHome } from '@/components/dashboard/staff-home';

const MANAGER_ROLES = new Set(['ADMIN', 'TREASURER']);

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export default async function WorkspaceDashboardPage({
  params,
}: PageProps<'/workspaces/[workspaceId]'>) {
  const { workspaceId } = await params;
  const { user, membership } = await requireMember(workspaceId);
  const now = new Date();
  const isManager = MANAGER_ROLES.has(membership.role);
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);

  return (
    <PageReveal>
      <PageHeader
        eyebrow={formatCairoLongDate(now, locale)}
        title={dictionary.dashboard.greeting(greetingFor(now, locale), firstName(user.name))}
        actions={
          isManager && (
            <div className="hidden gap-2 md:flex">
              <ManagerActions workspaceId={workspaceId} />
            </div>
          )
        }
      />
      <DashboardBody workspaceId={workspaceId} membership={membership} now={now} />
    </PageReveal>
  );
}

async function DashboardBody({
  workspaceId,
  membership,
  now,
}: {
  workspaceId: string;
  membership: Awaited<ReturnType<typeof requireMember>>['membership'];
  now: Date;
}) {
  if (MANAGER_ROLES.has(membership.role)) {
    const data = await loadManagerDashboard(workspaceId, now);
    return (
      <ManagerDashboard workspaceId={workspaceId} role={membership.role} data={data} now={now} />
    );
  }
  if (membership.role === 'STAFF') {
    const data = await loadStaffHome(workspaceId, {
      userId: membership.userId,
      role: membership.role,
    });
    return (
      <PageReveal>
        <StaffHome workspaceId={workspaceId} data={data} />
      </PageReveal>
    );
  }
  const data = await loadResidentHome(workspaceId, membership.userId, now);
  return (
    <PageReveal>
      <ResidentHome workspaceId={workspaceId} data={data} />
    </PageReveal>
  );
}
