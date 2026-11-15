import { requireVisibleUnit } from '@/server/route-guards';

/** Answers 404 for a missing record before the loading screen starts the response. */
export default async function UnitLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/units/[unitId]'>) {
  const { workspaceId, unitId } = await params;
  await requireVisibleUnit(workspaceId, unitId);
  return children;
}
