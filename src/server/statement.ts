import 'server-only';
import { notFound } from 'next/navigation';
import type { MemberRole } from '@/generated/prisma/client';
import { can } from '@/lib/permissions';
import { getUnit } from '@/server/services/unit';
import { getUnitResidents, isActiveResident, listStays } from '@/server/services/resident';
import { residentStatement, stayWindows } from '@/lib/statement-privacy';
import { getFeePlan, getUnitStatement, listRechargeablePeriods } from '@/server/services/ledger';
import { listSplitUnits } from '@/server/services/expense';

export async function loadUnitStatement(
  workspaceId: string,
  unitId: string,
  viewer: { userId: string; role: MemberRole },
) {
  const unit = await getUnit(workspaceId, unitId);
  if (!unit) {
    notFound();
  }
  const isManager = can(viewer.role, 'payments:record');
  if (!isManager && !(await isActiveResident(unit.id, viewer.userId))) {
    notFound();
  }

  const [allEntries, residents, feePlan, splitUnits, rechargeable] = await Promise.all([
    getUnitStatement(workspaceId, unit.id),
    getUnitResidents(workspaceId, unit.id),
    getFeePlan(workspaceId),
    listSplitUnits(workspaceId),
    isManager ? listRechargeablePeriods(workspaceId, unit.id) : Promise.resolve(new Set<string>()),
  ]);

  const entries = isManager
    ? allEntries.map((entry) => ({ ...entry, summary: null }))
    : await statementForResident(unit.id, viewer.userId, allEntries);

  return {
    unit,
    entries,
    residentNames: residents.current.map((residency) => residency.user.name),
    feePlan,
    splitUnits,
    isManager,
    rechargeable,
  };
}

/** A resident's view of the account: see lib/statement-privacy.ts. */
export async function statementForResident<
  Entry extends Awaited<ReturnType<typeof getUnitStatement>>[number],
>(unitId: string, userId: string, entries: Entry[]) {
  const stays = await listStays(unitId, userId);
  return residentStatement(entries, stayWindows(stays));
}
