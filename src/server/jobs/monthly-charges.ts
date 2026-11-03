// The monthly cron job that charges every workspace with a fee plan.
// Safe to run twice: the unique (unit, type, period) entry skips units already charged.
import 'server-only';
import { prisma } from '@/server/db';
import { periodOf } from '@/lib/money';
import { generateMonthlyCharges } from '@/server/services/ledger';
import { recordAudit } from '@/server/services/audit';

type WorkspaceResult =
  | { workspaceId: string; created: number; skipped: number }
  | { workspaceId: string; error: string };

async function chargeWorkspace(workspaceId: string, period: string): Promise<WorkspaceResult> {
  const result = await generateMonthlyCharges(workspaceId, period, null);
  if (result.created > 0) {
    await recordAudit({
      workspaceId,
      actorId: null,
      action: 'fees.charges_generated',
      details: { period, created: result.created, skipped: result.skipped },
    });
  }
  return { workspaceId, ...result };
}

// One failing workspace is logged and reported; it must not stop the others from being charged.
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
  const plans = await prisma.feePlan.findMany({ select: { workspaceId: true } });

  const results: WorkspaceResult[] = [];
  for (const { workspaceId } of plans) {
    results.push(await chargeWorkspaceSafely(workspaceId, period));
  }

  return { period, results };
}
