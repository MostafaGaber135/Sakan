import 'server-only';
import { listAnnouncements } from '@/server/services/announcement';
import { getExpenseSummary, getFundBalance } from '@/server/services/expense';
import {
  getCollectedInPeriod,
  listBalancesForUnits,
  listUnitBalanceDetails,
} from '@/server/services/ledger';
import { countActiveRequests, listActiveRequests } from '@/server/services/maintenance';
import { listPollSummaries, listVotingUnits } from '@/server/services/poll';
import { listUserUnits } from '@/server/services/resident';
import { listUnitLabels } from '@/server/services/unit';
import { periodOf, shiftPeriod } from '@/lib/money';
import type { MemberRole } from '@/generated/prisma/client';

const MAX_OWING_UNITS = 6;

export async function loadManagerDashboard(workspaceId: string, now = new Date()) {
  const period = periodOf(now);
  const previousPeriod = shiftPeriod(period, -1);

  const [fund, summary, previousSummary, collected, balances, pinned] = await Promise.all([
    getFundBalance(workspaceId),
    getExpenseSummary(workspaceId, period),
    getExpenseSummary(workspaceId, previousPeriod),
    getCollectedInPeriod(workspaceId, period),
    listUnitBalanceDetails(workspaceId),
    listAnnouncements(workspaceId, { pinnedOnly: true }),
  ]);

  const owing = balances.filter((unit) => unit.balance > 0).sort((a, b) => b.balance - a.balance);

  return {
    period,
    previousPeriod,
    fund,
    summary,
    spentChange: summary.totalPiasters - previousSummary.totalPiasters,
    collected,
    owedPiasters: owing.reduce((sum, unit) => sum + unit.balance, 0),
    owingCount: owing.length,
    unitCount: balances.length,
    owing: owing.slice(0, MAX_OWING_UNITS),
    pinned,
  };
}

export async function loadResidentHome(workspaceId: string, userId: string, now = new Date()) {
  const [units, unitLabels, votingUnits, polls, pinned, requests] = await Promise.all([
    listUserUnits(workspaceId, userId),
    listUnitLabels(workspaceId),
    listVotingUnits(workspaceId, userId),
    listPollSummaries(workspaceId, userId, now),
    listAnnouncements(workspaceId, { pinnedOnly: true }),
    listActiveRequests(workspaceId, userId, 'mine'),
  ]);
  const representedIds = new Set(votingUnits.map((unit) => unit.id));
  const balances = await listBalancesForUnits(
    workspaceId,
    units.map((unit) => unit.id),
  );
  const unitsWithBalance = units.map((unit) => ({
    ...unit,
    label: unitLabels.get(unit.id) ?? unit.number,
    balance: balances.get(unit.id) ?? 0,
    isRepresentative: representedIds.has(unit.id),
  }));

  return {
    period: periodOf(now),
    units: unitsWithBalance,
    pollsAwaitingVote: polls.filter((poll) => poll.myVote === 'needed'),
    pinned,
    requests,
  };
}

export async function loadStaffHome(
  workspaceId: string,
  actor: { userId: string; role: MemberRole },
) {
  const [assigned, requests, pinned] = await Promise.all([
    countActiveRequests(workspaceId, actor, { assignedToActor: true }),
    listActiveRequests(workspaceId, actor.userId, 'assigned'),
    listAnnouncements(workspaceId, { pinnedOnly: true }),
  ]);
  return { assigned, requests, pinned };
}
