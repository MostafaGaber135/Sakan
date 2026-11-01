import 'server-only';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { formatPiasters, periodOf } from '@/lib/money';
import { unitStatementPath } from '@/lib/paths';
import { paymentReminderEmail } from '@/lib/emails';
import { listUnitBalances } from '@/server/services/ledger';
import { sendEmail } from '@/server/email';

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

export async function runPaymentReminders(now = new Date()) {
  const period = periodOf(now);
  const appUrl = process.env.BETTER_AUTH_URL ?? '';
  const workspaces = await prisma.workspace.findMany({ select: { id: true, name: true } });

  let emailed = 0;
  let alreadyReminded = 0;

  for (const workspace of workspaces) {
    const owing = (await listUnitBalances(workspace.id)).filter((unit) => unit.balance > 0);

    for (const unit of owing) {
      if (!(await claimReminder(unit.id, period))) {
        alreadyReminded += 1;
        continue;
      }

      const residents = await prisma.unitResident.findMany({
        where: { unitId: unit.id, endDate: null },
        select: { user: { select: { name: true, email: true } } },
      });

      for (const { user } of residents) {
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
    }
  }

  return { period, emailed, alreadyReminded };
}
