import { workspacePath } from '@/lib/paths';
import { Tabs } from '@/components/ui/tabs';

type CommunityTabsProps = {
  workspaceId: string;
  active: 'announcements' | 'polls';
  openPolls: number;
};

export function CommunityTabs({ workspaceId, active, openPolls }: CommunityTabsProps) {
  return (
    <div className="-mx-4 px-4 md:hidden">
      <Tabs
        label="Community"
        items={[
          {
            href: workspacePath(workspaceId, 'announcements'),
            label: 'Announcements',
            active: active === 'announcements',
          },
          {
            href: workspacePath(workspaceId, 'polls'),
            label: 'Polls',
            count: openPolls,
            active: active === 'polls',
          },
        ]}
      />
    </div>
  );
}
