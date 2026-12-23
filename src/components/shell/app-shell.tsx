import type { ReactNode } from 'react';
import { mobileTabs, moreGroups, sidebarGroups } from '@/lib/navigation';
import type { loadWorkspaceShell } from '@/server/shell';
import { SakaiAssistant, SakaiLauncher } from '@/components/assistant/sakai-assistant';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

type WorkspaceShell = Awaited<ReturnType<typeof loadWorkspaceShell>>;

export function AppShell({ shell, children }: { shell: WorkspaceShell; children: ReactNode }) {
  const groups = sidebarGroups(shell.nav);
  const items = groups.flatMap((group) => group.items);

  const page = (
    <div className="flex min-h-dvh flex-col bg-bg">
      <Topbar
        user={shell.user}
        workspace={shell.current}
        workspaces={shell.workspaces}
        end={shell.assistant && <SakaiLauncher placement="bar" />}
      />
      <div className="flex flex-1 items-start">
        <Sidebar
          groups={groups}
          roleLabel={shell.current.roleLabel}
          workspaceSummary={shell.summary}
        />
        <main
          // Room below the last item, so the tab bar never covers it.
          className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-4 page-bottom-tabs md:px-10 md:pt-7"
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
    </div>
  );

  return shell.assistant ? (
    <SakaiAssistant workspaceId={shell.current.id} role={shell.role}>
      {page}
    </SakaiAssistant>
  ) : (
    page
  );
}
