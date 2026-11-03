// The monthly cron job that emails residents of units that still owe money.
// Safe to run twice: a unit is reminded at most once per period.
import 'server-only';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { formatPiasters, periodOf } from '@/lib/money';
import { unitStatementPath } from '@/lib/paths';
import { paymentReminderEmail } from '@/lib/emails';
import { listUnitBalances } from '@/server/services/ledger';
import { sendEmail } from '@/server/email';

type Workspace = { id: string; name: string };
type OwingUnit = Awaited<ReturnType<typeof listUnitBalances>>[number];
type ReminderTally = { emailed: number; alreadyReminded: number };

// The unique (unitId, period) row is the idempotency lock: only the first run of a month wins it.
async function claimReminder(unitId: string, period: string) {
  try {
    await prisma.paymentReminder.create({ data: { unitId, period } });
    return true;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return false;
    }
    throw error;
  }
}

async function listActiveResidents(unitId: string) {
  const residencies = await prisma.unitResident.findMany({
    where: { unitId, endDate: null },
    select: { user: { select: { name: true, email: true } } },
  });
  return residencies.map((residency) => residency.user);
}

async function emailUnitResidents(workspace: Workspace, unit: OwingUnit, appUrl: string) {
  let emailed = 0;
  for (const user of await listActiveResidents(unit.id)) {
    try {
      await sendEmail({
        to: user.email,
        ...paymentReminderEmail({
          name: user.name,
          workspaceName: workspace.name,
          unitLabel: `${unit.building.name} · Unit ${unit.number}`,
          amount: formatPiasters(unit.balance),
          link: `${appUrl}${unitStatementPath(workspace.id, unit.id)}`,
        }),
      });
      emailed += 1;
    } catch (error) {
      console.error(`Payment reminder to ${user.email} failed`, error);
    }
  }
  return emailed;
}

async function remindWorkspace(
  workspace: Workspace,
  period: string,
  appUrl: string,
  tally: ReminderTally,
) {
  const owing = (await listUnitBalances(workspace.id)).filter((unit) => unit.balance > 0);

  for (const unit of owing) {
    if (!(await claimReminder(unit.id, period))) {
      tally.alreadyReminded += 1;
      continue;
    }
    tally.emailed += await emailUnitResidents(workspace, unit, appUrl);
  }
}

export async function runPaymentReminders(now = new Date()) {
  const period = periodOf(now);
  const appUrl = process.env.BETTER_AUTH_URL ?? '';
  const workspaces = await prisma.workspace.findMany({ select: { id: true, name: true } });

  const tally: ReminderTally = { emailed: 0, alreadyReminded: 0 };
  for (const workspace of workspaces) {
    await remindWorkspace(workspace, period, appUrl, tally);
  }

  return { period, ...tally };
}
