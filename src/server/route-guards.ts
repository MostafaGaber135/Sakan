import 'server-only';
import { notFound } from 'next/navigation';
import { can } from '@/lib/permissions';
import { requireMember } from '@/server/auth/permissions';
import { findChatForMember } from '@/server/services/chat';
import { getMaintenanceRequest } from '@/server/services/maintenance';
import { pollExists } from '@/server/services/poll';
import { isActiveResident } from '@/server/services/resident';
import { getUnit } from '@/server/services/unit';

/*
 * Each check runs in the layout of a page about one record, before its loading screen starts the
 * response, so a missing record — or one the viewer may not see — answers with a real 404.
 */

export async function requireVisibleUnit(workspaceId: string, unitId: string) {
  const { membership } = await requireMember(workspaceId);
  const unit = await getUnit(workspaceId, unitId);
  const visible =
    unit &&
    (can(membership.role, 'payments:record') ||
      (await isActiveResident(unit.id, membership.userId)));
  if (!visible) {
    notFound();
  }
}

export async function requireVisibleRequest(workspaceId: string, requestId: string) {
  const { membership } = await requireMember(workspaceId);
  const request = await getMaintenanceRequest(
    workspaceId,
    { userId: membership.userId, role: membership.role },
    requestId,
  );
  if (!request) {
    notFound();
  }
}

export async function requireExistingPoll(workspaceId: string, pollId: string) {
  await requireMember(workspaceId);
  if (!(await pollExists(workspaceId, pollId))) {
    notFound();
  }
}

export async function requireVisibleChat(workspaceId: string, chatId: string) {
  const { user } = await requireMember(workspaceId);
  if (!(await findChatForMember(workspaceId, chatId, user.id))) {
    notFound();
  }
}
