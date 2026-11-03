import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import type { AddResidentInput } from '@/lib/validators/resident';
import {
  createResidency,
  endResidency,
  getUnitResidents,
  updateUnitRepresentative,
  isActiveResident,
  listUserUnits,
} from '@/server/services/resident';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function createUnitIn(workspaceId: string) {
  const building = await prisma.building.create({ data: { workspaceId, name: 'Block A' } });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number: '101', floor: 1, areaSqm: 120 },
  });
}

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const unit = await createUnitIn(workspace.id);
  const { user: resident } = await addMember(workspace.id, 'resident@test.com');
  return { workspace, admin, unit, resident };
}

function residentInput(
  unitId: string,
  userId: string,
  overrides: Partial<AddResidentInput> = {},
): AddResidentInput {
  return { unitId, userId, type: 'OWNER', isRepresentative: false, ...overrides };
}

describe('createResidency', () => {
  it('links a member to a unit', async () => {
    const { workspace, unit, resident } = await setup();

    await createResidency(workspace.id, residentInput(unit.id, resident.id, { type: 'TENANT' }));

    const residencies = await prisma.unitResident.findMany({ where: { unitId: unit.id } });
    expect(residencies).toHaveLength(1);
    expect(residencies[0].userId).toBe(resident.id);
    expect(residencies[0].type).toBe('TENANT');
    expect(residencies[0].endDate).toBeNull();
  });

  it('refuses a user who is not a member', async () => {
    const { workspace, unit } = await setup();
    const stranger = await createUser('stranger@test.com');

    await expect(
      createResidency(workspace.id, residentInput(unit.id, stranger.id)),
    ).rejects.toThrow('This user is not a member of the workspace.');
  });

  it('refuses a unit from another workspace', async () => {
    const { workspace, resident } = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherUnit = await createUnitIn(other.workspace.id);

    await expect(
      createResidency(workspace.id, residentInput(otherUnit.id, resident.id)),
    ).rejects.toThrow('Unit not found.');
  });

  it('refuses the same member twice in the same unit', async () => {
    const { workspace, unit, resident } = await setup();
    await createResidency(workspace.id, residentInput(unit.id, resident.id));

    await expect(
      createResidency(workspace.id, residentInput(unit.id, resident.id)),
    ).rejects.toThrow('This member already lives in this unit.');
  });

  it('allows the member to move back in after the previous residency ended', async () => {
    const { workspace, unit, resident } = await setup();
    const first = await createResidency(workspace.id, residentInput(unit.id, resident.id));
    await endResidency(workspace.id, first.id);

    await createResidency(workspace.id, residentInput(unit.id, resident.id));

    const residencies = await prisma.unitResident.findMany({ where: { unitId: unit.id } });
    expect(residencies).toHaveLength(2);
  });

  it('keeps only one representative per unit', async () => {
    const { workspace, admin, unit, resident } = await setup();
    await createResidency(
      workspace.id,
      residentInput(unit.id, resident.id, { isRepresentative: true }),
    );

    await createResidency(
      workspace.id,
      residentInput(unit.id, admin.id, { isRepresentative: true }),
    );

    const representatives = await prisma.unitResident.findMany({
      where: { unitId: unit.id, isRepresentative: true },
    });
    expect(representatives.map((residency) => residency.userId)).toEqual([admin.id]);
  });
});

describe('updateUnitRepresentative', () => {
  it('moves the representative role to another resident', async () => {
    const { workspace, admin, unit, resident } = await setup();
    await createResidency(
      workspace.id,
      residentInput(unit.id, resident.id, { isRepresentative: true }),
    );
    const adminResidency = await createResidency(workspace.id, residentInput(unit.id, admin.id));

    await updateUnitRepresentative(workspace.id, adminResidency.id);

    const representatives = await prisma.unitResident.findMany({
      where: { unitId: unit.id, isRepresentative: true },
    });
    expect(representatives.map((residency) => residency.userId)).toEqual([admin.id]);
  });
});

describe('endResidency', () => {
  it('keeps the record with an end date and removes the representative role', async () => {
    const { workspace, unit, resident } = await setup();
    const residency = await createResidency(
      workspace.id,
      residentInput(unit.id, resident.id, { isRepresentative: true }),
    );

    await endResidency(workspace.id, residency.id);

    const ended = await prisma.unitResident.findUniqueOrThrow({ where: { id: residency.id } });
    expect(ended.endDate).not.toBeNull();
    expect(ended.isRepresentative).toBe(false);
  });

  it('refuses a residency from another workspace', async () => {
    const mine = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherUnit = await createUnitIn(other.workspace.id);
    const otherResidency = await createResidency(
      other.workspace.id,
      residentInput(otherUnit.id, other.admin.id),
    );

    await expect(endResidency(mine.workspace.id, otherResidency.id)).rejects.toThrow(
      'Resident not found.',
    );
  });
});

describe('isActiveResident', () => {
  it('is true while the member lives in the unit and false after moving out', async () => {
    const { workspace, unit, resident } = await setup();
    const residency = await createResidency(workspace.id, residentInput(unit.id, resident.id));

    expect(await isActiveResident(unit.id, resident.id)).toBe(true);

    await endResidency(workspace.id, residency.id);

    expect(await isActiveResident(unit.id, resident.id)).toBe(false);
  });
});

describe('listUserUnits', () => {
  it('returns only the units the member currently lives in', async () => {
    const { workspace, unit, resident } = await setup();
    const oldUnit = await prisma.unit.create({
      data: {
        workspaceId: workspace.id,
        buildingId: unit.buildingId,
        number: '102',
        floor: 1,
        areaSqm: 100,
      },
    });
    await createResidency(workspace.id, residentInput(unit.id, resident.id));
    const oldResidency = await createResidency(
      workspace.id,
      residentInput(oldUnit.id, resident.id),
    );
    await endResidency(workspace.id, oldResidency.id);

    const units = await listUserUnits(workspace.id, resident.id);

    expect(units.map((myUnit) => myUnit.id)).toEqual([unit.id]);
  });
});

describe('getUnitResidents', () => {
  it('splits current and past residents of a unit in the workspace', async () => {
    const { workspace, unit, resident, admin } = await setup();
    await createResidency(workspace.id, residentInput(unit.id, resident.id));
    const past = await createResidency(workspace.id, residentInput(unit.id, admin.id));
    await endResidency(workspace.id, past.id);

    const residents = await getUnitResidents(workspace.id, unit.id);

    expect(residents.current.map((residency) => residency.user.id)).toEqual([resident.id]);
    expect(residents.past.map((residency) => residency.user.id)).toEqual([admin.id]);
  });

  it('returns nothing for a unit in another workspace', async () => {
    const { unit, resident, workspace } = await setup();
    await createResidency(workspace.id, residentInput(unit.id, resident.id));
    const other = await createWorkspaceWithAdmin('other@test.com');

    expect(await getUnitResidents(other.workspace.id, unit.id)).toEqual({ current: [], past: [] });
  });
});
