import 'server-only';
import type { MemberRole } from '@/generated/prisma/client';
import { can } from '@/lib/permissions';
import { searchAnnouncements } from '@/server/services/announcement';
import { searchMaintenanceRequests } from '@/server/services/maintenance';
import { searchMembers } from '@/server/services/member';
import { searchPolls } from '@/server/services/poll';
import { listUserUnits } from '@/server/services/resident';
import { searchUnits } from '@/server/services/unit';

export const MIN_SEARCH_LENGTH = 2;
const RESULTS_PER_KIND = 6;

type Viewer = { userId: string; role: MemberRole };

async function unitsFor(workspaceId: string, viewer: Viewer, query: string) {
  if (can(viewer.role, 'payments:record') || can(viewer.role, 'units:manage')) {
    return searchUnits(workspaceId, query, RESULTS_PER_KIND);
  }
  const ownUnits = await listUserUnits(workspaceId, viewer.userId);
  if (ownUnits.length === 0) {
    return [];
  }
  return searchUnits(
    workspaceId,
    query,
    RESULTS_PER_KIND,
    ownUnits.map((unit) => unit.id),
  );
}

export async function searchWorkspace(workspaceId: string, viewer: Viewer, rawQuery: string) {
  const query = rawQuery.trim();
  if (query.length < MIN_SEARCH_LENGTH) {
    return null;
  }

  const [units, people, requests, announcements, polls] = await Promise.all([
    unitsFor(workspaceId, viewer, query),
    can(viewer.role, 'members:invite')
      ? searchMembers(workspaceId, query, RESULTS_PER_KIND)
      : Promise.resolve([]),
    searchMaintenanceRequests(workspaceId, viewer, query, RESULTS_PER_KIND),
    searchAnnouncements(workspaceId, query, RESULTS_PER_KIND),
    viewer.role === 'STAFF'
      ? Promise.resolve([])
      : searchPolls(workspaceId, query, RESULTS_PER_KIND),
  ]);

  return { units, people, requests, announcements, polls };
}
