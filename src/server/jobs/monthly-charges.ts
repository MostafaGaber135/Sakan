import 'server-only';
import { prisma } from '@/server/db';
import { periodOf } from '@/lib/money';
import { generateMonthlyCharges } from '@/server/services/ledger';
import { recordAudit } from '@/server/services/audit';

type WorkspaceResult =
  | { workspaceId: string; created: number; skipped: number }
  | { workspaceId: string; error: string };

export async function runMonthlyCharges(now = new Date()) {
  const period = periodOf(now);
  const plans = await prisma.feePlan.findMany({ select: { workspaceId: true } });

  const results: WorkspaceResult[] = [];
  for (const { workspaceId } of plans) {
    try {
      const result = await generateMonthlyCharges(workspaceId, period, null);
      if (result.created > 0) {
        await recordAudit({
          workspaceId,
          actorId: null,
          action: 'fees.charges_generated',
          details: { period, created: result.created, skipped: result.skipped },
        });
      }
      results.push({ workspaceId, ...result });
    } catch (error) {
      console.error(`Monthly charges failed for ${workspaceId}`, error);
      results.push({
        workspaceId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return { period, results };
}
