import 'server-only';
import { prisma } from '@/server/db';
import { periodOf } from '@/lib/money';
import { generateMonthlyCharges } from '@/server/services/ledger';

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
