import { workspacePath } from '@/lib/paths';
import { Tabs } from '@/components/ui/tabs';
import { getDictionary } from '@/server/i18n';

type CommunityTabsProps = {
  workspaceId: string;
  active: 'announcements' | 'polls';
  openPolls: number;
};

export async function CommunityTabs({ workspaceId, active, openPolls }: CommunityTabsProps) {
  const text = (await getDictionary()).community;
  return (
    <div className="-mx-4 px-4 md:hidden">
      <Tabs
        label={text.label}
        items={[
          {
            href: workspacePath(workspaceId, 'announcements'),
            label: text.announcements.title,
            active: active === 'announcements',
          },
          {
            href: workspacePath(workspaceId, 'polls'),
            label: text.polls.title,
            count: openPolls,
            active: active === 'polls',
          },
        ]}
      />
    </div>
  );
}
