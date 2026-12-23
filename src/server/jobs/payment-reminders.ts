import 'server-only';
import { prisma } from '@/server/db';
import { isUniqueConstraintError } from '@/server/db-errors';
import { formatPiasters, periodOf } from '@/lib/money';
import { unitStatementPath } from '@/lib/paths';
import { appUrl } from '@/lib/app-url';
import { paymentReminderEmail } from '@/lib/emails';
import { listUnitBalances } from '@/server/services/ledger';
import { sendEmails, type EmailMessage } from '@/server/email';
import { storedEmailLanguage } from '@/server/email-language';
import { ALL_DEMO_WORKSPACE_IDS } from '@/lib/demo';

type Workspace = { id: string; name: string };
type OwingUnit = Awaited<ReturnType<typeof listUnitBalances>>[number];
type ReminderTally = { alreadyReminded: number };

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
    select: { user: { select: { name: true, email: true, locale: true } } },
  });
  return residencies.map((residency) => residency.user);
}

async function remindersForUnit(
  workspace: Workspace,
  unit: OwingUnit,
  appUrl: string,
): Promise<EmailMessage[]> {
  const residents = await listActiveResidents(unit.id);
  return residents.map((user) => {
    const language = storedEmailLanguage(user.locale);
    const text = language.dictionary.emails.paymentReminder;
    return {
      to: user.email,
      ...paymentReminderEmail(
        {
          name: user.name,
          workspaceName: workspace.name,
          unitLabel: text.unitLabel(unit.building.name, unit.number),
          amount: formatPiasters(unit.balance),
          link: `${appUrl}${unitStatementPath(workspace.id, unit.id)}`,
        },
        language,
      ),
    };
  });
}

async function collectWorkspaceReminders(
  workspace: Workspace,
  period: string,
  appUrl: string,
  tally: ReminderTally,
) {
  const owing = (await listUnitBalances(workspace.id)).filter((unit) => unit.balance > 0);
  const messages: EmailMessage[] = [];

  for (const unit of owing) {
    if (!(await claimReminder(unit.id, period))) {
      tally.alreadyReminded += 1;
      continue;
    }
    messages.push(...(await remindersForUnit(workspace, unit, appUrl)));
  }
  return messages;
}

export async function runPaymentReminders(now = new Date()) {
  const period = periodOf(now);
  const baseUrl = appUrl();
  // The demo building's people are fake and must never be emailed.
  const workspaces = await prisma.workspace.findMany({
    where: { id: { notIn: ALL_DEMO_WORKSPACE_IDS } },
    select: { id: true, name: true },
  });

  const tally: ReminderTally = { alreadyReminded: 0 };
  const messages: EmailMessage[] = [];
  for (const workspace of workspaces) {
    messages.push(...(await collectWorkspaceReminders(workspace, period, baseUrl, tally)));
  }

  const { sent, failed } = await sendEmails(messages);
  return { period, emailed: sent, failed, ...tally };
}
