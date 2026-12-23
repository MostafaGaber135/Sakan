import { MapPin } from 'lucide-react';
import { PageReveal } from '@/components/motion/page-reveal';
import { googleMapsUrl } from '@/lib/chat-location';
import { requireMember } from '@/server/auth/permissions';
import { loadManagerDashboard, loadResidentHome, loadStaffHome } from '@/server/dashboard';
import { formatCairoLongDate, greetingFor } from '@/lib/format';
import { PageHeader } from '@/components/ui/page-header';
import { SakaiLauncher } from '@/components/assistant/sakai-assistant';
import { getDictionary, getLocale } from '@/server/i18n';
import { ManagerActions, ManagerDashboard } from '@/components/dashboard/manager-dashboard';
import { ResidentHome } from '@/components/dashboard/resident-home';
import { StaffHome } from '@/components/dashboard/staff-home';

const MANAGER_ROLES = new Set(['ADMIN', 'TREASURER']);

type Place = { address: string | null; latitude: number | null; longitude: number | null };

function hasPlace({ address, latitude }: Place) {
  return Boolean(address) || latitude !== null;
}

function BuildingPlace({ place, openOnMap }: { place: Place; openOnMap: string }) {
  const { address, latitude, longitude } = place;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {address && <span>{address}</span>}
      {latitude !== null && longitude !== null && (
        <a
          href={googleMapsUrl({ latitude, longitude })}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm"
        >
          <MapPin size={14} strokeWidth={1.75} aria-hidden />
          {openOnMap}
        </a>
      )}
    </span>
  );
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

export default async function WorkspaceDashboardPage({
  params,
}: PageProps<'/workspaces/[workspaceId]'>) {
  const { workspaceId } = await params;
  const { user, membership, workspace } = await requireMember(workspaceId);
  const now = new Date();
  const isManager = MANAGER_ROLES.has(membership.role);
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);

  return (
    <PageReveal>
      {/* Home has no phone header: Sakai's button sits beside the greeting instead. */}
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <PageHeader
            eyebrow={formatCairoLongDate(now, locale)}
            title={dictionary.dashboard.greeting(greetingFor(now, locale), firstName(user.name))}
            description={
              hasPlace(workspace) && (
                <BuildingPlace place={workspace} openOnMap={dictionary.dashboard.openOnMap} />
              )
            }
            actions={
              isManager && (
                <div className="hidden gap-2 md:flex">
                  <ManagerActions workspaceId={workspaceId} />
                </div>
              )
            }
          />
        </div>
        <SakaiLauncher placement="header" className="-me-1.5 md:hidden" />
      </div>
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
