import type { ReactNode } from 'react';
import { workspacePath } from '@/lib/paths';
import { SearchInput } from '@/components/ui/input';
import { Brand } from './brand';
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

// Desktop top bar: brand, workspace switcher, search and the account menu.
export function Topbar({ user, workspace, workspaces = [], start, end }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 hidden h-14 items-center gap-3 border-b border-border bg-surface ps-4 pe-5 md:flex">
      <Brand />
      {(workspace || start) && (
        <span aria-hidden className="text-text-3">
          /
        </span>
      )}
      {workspace && <WorkspaceSwitcher current={workspace} workspaces={workspaces} />}
      {start}
      <div className="ms-auto flex items-center gap-4">
        {workspace && (
          <form role="search" action={workspacePath(workspace.id, 'search')} className="w-[280px]">
            <SearchInput
              name="q"
              placeholder="Search units, people, requests"
              aria-label="Search"
            />
          </form>
        )}
        {end}
        <ProfileMenu user={user} />
      </div>
    </header>
  );
}
