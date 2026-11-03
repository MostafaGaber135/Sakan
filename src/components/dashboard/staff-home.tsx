import { Wrench } from 'lucide-react';
import type { loadStaffHome } from '@/server/dashboard';
import { workspacePath } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PinnedAnnouncementsCard } from './pinned-announcements-card';

type StaffHomeData = Awaited<ReturnType<typeof loadStaffHome>>;

export function StaffHome({ workspaceId, data }: { workspaceId: string; data: StaffHomeData }) {
  const maintenanceHref = `${workspacePath(workspaceId, 'maintenance')}?assignee=me`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Card>
        <EmptyState
          icon={Wrench}
          title={
            data.assigned === 0
              ? 'Nothing assigned to you'
              : `${data.assigned} request${data.assigned === 1 ? '' : 's'} assigned to you`
          }
          body="Open and in-progress requests an admin gave you appear in Assigned to me."
          action={
            <ButtonLink href={maintenanceHref} variant="primary" size="sm">
              Assigned to me
            </ButtonLink>
          }
        />
      </Card>
      <PinnedAnnouncementsCard
        announcements={data.pinned}
        allHref={workspacePath(workspaceId, 'announcements')}
      />
    </div>
  );
}
