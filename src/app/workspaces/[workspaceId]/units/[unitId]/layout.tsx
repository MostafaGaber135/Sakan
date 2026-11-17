import { requireVisibleUnit } from '@/server/route-guards';

/** Return a real 404 before the loading screen starts streaming. */
export default async function UnitLayout({
  children,
  params,
}: LayoutProps<'/workspaces/[workspaceId]/units/[unitId]'>) {
  const { workspaceId, unitId } = await params;
  await requireVisibleUnit(workspaceId, unitId);
  return children;
}
