import { Wrench } from 'lucide-react';
import type { loadStaffHome } from '@/server/dashboard';
import { formatCairoDateTime } from '@/lib/format';
import { requestStage } from '@/lib/maintenance-list';
import { maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { EmptyState } from '@/components/ui/empty-state';
import { ActiveRequestsCard } from '@/components/maintenance/active-requests-card';
import { PinnedAnnouncementsCard } from './pinned-announcements-card';

type StaffHomeData = Awaited<ReturnType<typeof loadStaffHome>>;

export function StaffHome({ workspaceId, data }: { workspaceId: string; data: StaffHomeData }) {
  return (
    <div className="flex flex-col gap-6">
      <ActiveRequestsCard
        title="Assigned to you"
        allHref={workspacePath(workspaceId, 'maintenance')}
        allLabel={data.assigned > data.requests.length ? `All ${data.assigned}` : 'All assigned'}
        showPriority
        items={data.requests.map((request) => ({
          id: request.id,
          href: maintenanceRequestPath(workspaceId, request.id),
          title: request.title,
          stage: requestStage(request),
          priority: request.priority,
          meta: `${request.unit?.number ?? 'Common area'} · opened ${formatCairoDateTime(request.createdAt)}`,
        }))}
        empty={
          <EmptyState
            icon={Wrench}
            title="Nothing assigned to you"
            body="Requests an admin gives you appear here."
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
