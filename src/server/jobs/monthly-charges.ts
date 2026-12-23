import 'server-only';
import { prisma } from '@/server/db';
import { periodOf } from '@/lib/money';
import { generateMonthlyCharges } from '@/server/services/ledger';
import { withAudit } from '@/server/services/audit';
import { ALL_DEMO_WORKSPACE_IDS } from '@/lib/demo';

type WorkspaceResult =
  | { workspaceId: string; created: number; skipped: number }
  | { workspaceId: string; error: string };

async function chargeWorkspace(workspaceId: string, period: string): Promise<WorkspaceResult> {
  const result = await withAudit(
    (transaction) => generateMonthlyCharges(workspaceId, period, null, transaction),
    (charged) =>
      charged.created > 0
        ? {
            workspaceId,
            actorId: null,
            action: 'fees.charges_generated',
            details: { period, created: charged.created, skipped: charged.skipped },
          }
        : null,
  );
  return { workspaceId, ...result };
}

async function chargeWorkspaceSafely(workspaceId: string, period: string) {
  try {
    return await chargeWorkspace(workspaceId, period);
  } catch (error) {
    console.error(`Monthly charges failed for ${workspaceId}`, error);
    return { workspaceId, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

export async function runMonthlyCharges(now = new Date()) {
  const period = periodOf(now);
  // The demo building adds its own charges when it refreshes (see server/demo/refresh.ts).
  const plans = await prisma.feePlan.findMany({
    where: { workspaceId: { notIn: ALL_DEMO_WORKSPACE_IDS } },
    select: { workspaceId: true },
  });

  const results: WorkspaceResult[] = [];
  for (const { workspaceId } of plans) {
    results.push(await chargeWorkspaceSafely(workspaceId, period));
  }

  return { period, results };
}
