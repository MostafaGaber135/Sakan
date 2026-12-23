import type { ReactNode } from 'react';
import { PROFILE_FROM_PARAM, PROFILE_PATH, workspacePath } from '@/lib/paths';
import { SearchInput } from '@/components/ui/input';
import { getDictionary } from '@/server/i18n';
import { DemoBanner } from '@/components/demo/demo-banner';
import { Brand } from './brand';
import { NotificationBell } from './notification-bell';
import { ProfileMenu } from './profile-menu';
import { WorkspaceSwitcher } from './workspace-switcher';
import type { ShellUser, WorkspaceOption } from './types';

type TopbarProps = {
  user: ShellUser;
  workspace?: WorkspaceOption & { roleLabel: string };
  workspaces?: WorkspaceOption[];
  start?: ReactNode;
  end?: ReactNode;
};

export async function Topbar({ user, workspace, workspaces = [], start, end }: TopbarProps) {
  const dictionary = await getDictionary();
  return (
    <>
      {user.demo && <DemoBanner />}
      <header className="sticky top-0 z-20 hidden h-14 items-center gap-3 border-b border-border bg-surface ps-4 pe-5 md:flex">
        <Brand name={dictionary.common.brand} />
        {(workspace || start) && (
          <span aria-hidden className="text-text-3">
            /
          </span>
        )}
        {workspace && <WorkspaceSwitcher current={workspace} workspaces={workspaces} />}
        {start}
        <div className="ms-auto flex items-center gap-4">
          {workspace && (
            <form role="search" action={workspacePath(workspace.id, 'search')} className="w-70">
              <SearchInput
                name="q"
                placeholder={dictionary.common.searchPlaceholder}
                aria-label={dictionary.common.search}
              />
            </form>
          )}
          {end}
          <NotificationBell unread={user.unreadNotifications} />
          <ProfileMenu
            user={user}
            profileHref={
              workspace ? `${PROFILE_PATH}?${PROFILE_FROM_PARAM}=${workspace.id}` : PROFILE_PATH
            }
          />
        </div>
      </header>
    </>
  );
}
