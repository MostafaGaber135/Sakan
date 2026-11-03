import 'server-only';
import type { MemberRole } from '@/generated/prisma/client';
import { can } from '@/lib/permissions';
import { getOwedTotal, listBalancesForUnits } from '@/server/services/ledger';
import { listInvitationsForEmail } from '@/server/services/invitation';
import { listUserSessions } from '@/server/services/profile';
import { listWorkspacesForUser } from '@/server/services/workspace';
import { listUserUnitsByWorkspace } from '@/server/services/resident';

export type WorkspaceMoney =
  { kind: 'owed'; piasters: number } | { kind: 'mine'; piasters: number } | { kind: 'none' };

async function moneyFor(
  workspaceId: string,
  role: MemberRole,
  unitIds: string[],
): Promise<WorkspaceMoney> {
  if (can(role, 'payments:record')) {
    return { kind: 'owed', piasters: await getOwedTotal(workspaceId) };
  }
  if (unitIds.length === 0) {
    return { kind: 'none' };
  }
  const balances = await listBalancesForUnits(workspaceId, unitIds);
  const total = [...balances.values()].reduce((sum, balance) => sum + balance, 0);
  return { kind: 'mine', piasters: total };
}

export async function loadWorkspacesHome(user: { id: string; email: string }) {
  const [workspaces, unitsByWorkspace, invitations, sessions] = await Promise.all([
    listWorkspacesForUser(user.id),
    listUserUnitsByWorkspace(user.id),
    listInvitationsForEmail(user.email),
    listUserSessions(user.id),
  ]);

  const rows = await Promise.all(
    workspaces.map(async (workspace) => {
      const role = workspace.members[0]?.role ?? 'RESIDENT';
      const units = unitsByWorkspace.get(workspace.id) ?? [];
      return {
        id: workspace.id,
        name: workspace.name,
        address: workspace.address,
        role,
        buildingCount: workspace._count.buildings,
        unitCount: workspace._count.units,
        myUnits: units.map((unit) => unit.number),
        money: await moneyFor(
          workspace.id,
          role,
          units.map((unit) => unit.id),
        ),
      };
    }),
  );

  return { workspaces: rows, invitations, deviceCount: sessions.length };
}
