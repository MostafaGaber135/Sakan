'use client';

import { Check, ChevronsUpDown, LayoutGrid, Plus } from 'lucide-react';
import { HOME_PATH, workspacePath } from '@/lib/paths';
import { Menu, MenuLabel, MenuLink, MenuSeparator } from '@/components/ui/menu';
import { useDictionary } from '@/components/i18n/locale-provider';
import { WorkspaceMark } from './brand';
import type { WorkspaceOption } from './types';

type WorkspaceSwitcherProps = {
  current: WorkspaceOption & { roleLabel: string };
  workspaces: WorkspaceOption[];
};

export function WorkspaceSwitcher({ current, workspaces }: WorkspaceSwitcherProps) {
  const dictionary = useDictionary();
  return (
    <Menu
      className="w-72"
      trigger={(triggerProps) => (
        <button
          type="button"
          {...triggerProps}
          className="flex h-10 items-center gap-2.5 rounded-md px-2 text-start text-text hover:bg-surface-2"
        >
          <WorkspaceMark name={current.name} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">{current.name}</span>
            <span className="text-xs text-text-3">{current.roleLabel}</span>
          </span>
          <ChevronsUpDown size={14} strokeWidth={1.75} aria-hidden className="text-text-3" />
        </button>
      )}
    >
      <MenuLabel>{dictionary.accountMenu.switchWorkspace}</MenuLabel>
      {workspaces.map((workspace) => (
        <MenuLink key={workspace.id} href={workspacePath(workspace.id)} className="py-1.5">
          <WorkspaceMark name={workspace.name} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium">{workspace.name}</span>
            <span className="text-xs text-text-3">{workspace.detail}</span>
          </span>
          {workspace.id === current.id && (
            <Check
              size={16}
              strokeWidth={1.75}
              aria-label={dictionary.nav.current}
              className="text-text-2"
            />
          )}
        </MenuLink>
      ))}
      <MenuSeparator />
      <MenuLink href={HOME_PATH} icon={LayoutGrid}>
        {dictionary.nav.allWorkspaces}
      </MenuLink>
      <MenuLink href={`${HOME_PATH}?create=workspace`} icon={Plus}>
        {dictionary.nav.createWorkspace}
      </MenuLink>
    </Menu>
  );
}
