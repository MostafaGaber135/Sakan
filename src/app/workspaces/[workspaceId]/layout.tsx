import { loadWorkspaceShell } from '@/server/shell';
import { AppShell } from '@/components/shell/app-shell';

export default async function WorkspaceLayout({
  params,
  children,
}: LayoutProps<'/workspaces/[workspaceId]'>) {
  const { workspaceId } = await params;
  const shell = await loadWorkspaceShell(workspaceId);

  return <AppShell shell={shell}>{children}</AppShell>;
}
