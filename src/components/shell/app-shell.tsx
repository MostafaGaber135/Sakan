import type { ReactNode } from 'react';
import { cx } from '@/lib/class-names';
import { mobileTabs, moreGroups, sidebarGroups } from '@/lib/navigation';
import type { loadWorkspaceShell } from '@/server/shell';
import { SakaiAssistant } from '@/components/assistant/sakai-assistant';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

type WorkspaceShell = Awaited<ReturnType<typeof loadWorkspaceShell>>;

export function AppShell({ shell, children }: { shell: WorkspaceShell; children: ReactNode }) {
  const groups = sidebarGroups(shell.nav);
  const items = groups.flatMap((group) => group.items);

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <Topbar user={shell.user} workspace={shell.current} workspaces={shell.workspaces} />
      <div className="flex flex-1 items-start">
        <Sidebar
          groups={groups}
          roleLabel={shell.current.roleLabel}
          workspaceSummary={shell.summary}
        />
        <main
          className={cx(
            'flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 md:px-10 md:pt-7',
            // Room below the last item, so Sakai's floating button never covers it.
            shell.assistant ? 'pb-40 md:pb-28' : 'pb-24 md:pb-16',
          )}
        >
          {children}
        </main>
      </div>
      <MobileNav
        tabs={mobileTabs(shell.nav)}
        moreGroups={moreGroups(shell.nav)}
        allItems={items}
        user={shell.user}
      />
      {shell.assistant && <SakaiAssistant workspaceId={shell.current.id} role={shell.role} />}
    </div>
  );
}
