import { Wrench } from 'lucide-react';
import type { loadStaffHome } from '@/server/dashboard';
import { formatCairoDateTime } from '@/lib/format';
import { requestStage } from '@/lib/maintenance-list';
import { maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { EmptyState } from '@/components/ui/empty-state';
import { ActiveRequestsCard } from '@/components/maintenance/active-requests-card';
import { PinnedAnnouncementsCard } from './pinned-announcements-card';
import { getDictionary, getLocale } from '@/server/i18n';

type StaffHomeData = Awaited<ReturnType<typeof loadStaffHome>>;

export async function StaffHome({ workspaceId, data }: { workspaceId: string; data: StaffHomeData }) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.dashboard.staff;
  return (
    <div className="flex flex-col gap-6">
      <ActiveRequestsCard
        title={text.assignedToYou}
        allHref={workspacePath(workspaceId, 'maintenance')}
        allLabel={data.assigned > data.requests.length ? text.allCount(data.assigned) : text.allAssigned}
        showPriority
        items={data.requests.map((request) => ({
          id: request.id,
          href: maintenanceRequestPath(workspaceId, request.id),
          title: request.title,
          stage: requestStage(request),
          priority: request.priority,
          meta: text.requestMeta(
            request.unit?.number ?? text.commonArea,
            formatCairoDateTime(request.createdAt, locale),
          ),
        }))}
        empty={
          <EmptyState
            icon={Wrench}
            title={text.nothingTitle}
            body={text.nothingBody}
          />
        }
      />
      <PinnedAnnouncementsCard
        announcements={data.pinned}
        allHref={workspacePath(workspaceId, 'announcements')}
      />
    </div>
  );
}
