// Loads one unit's statement page: the access check, the ledger, the residents and what
// is needed to explain each charge. Admins, treasurers and the unit's current residents only.
import 'server-only';
import { notFound } from 'next/navigation';
import type { MemberRole } from '@/generated/prisma/client';
import { can } from '@/lib/permissions';
import { getUnit } from '@/server/services/unit';
import { getUnitResidents, isActiveResident } from '@/server/services/resident';
import { getFeePlan, getUnitStatement } from '@/server/services/ledger';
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

  const [entries, residents, feePlan, splitUnits] = await Promise.all([
    getUnitStatement(workspaceId, unit.id),
    getUnitResidents(workspaceId, unit.id),
    getFeePlan(workspaceId),
    listSplitUnits(workspaceId),
  ]);

  return {
    unit,
    entries,
    residentNames: residents.current.map((residency) => residency.user.name),
    feePlan,
    splitUnits,
    isManager,
  };
}
