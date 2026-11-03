import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { createUnit, listUnits, updateUnit, getUnit } from '@/server/services/unit';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function createBuildingIn(workspaceId: string, name = 'Block A') {
  return prisma.building.create({ data: { workspaceId, name } });
}

function unitInput(buildingId: string, number = '101') {
  return { buildingId, number, floor: 1, areaSqm: 120, occupants: 3 };
}

describe('createUnit', () => {
  it('adds a unit to the building', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const building = await createBuildingIn(workspace.id);

    await createUnit(workspace.id, unitInput(building.id));

    const units = await listUnits(workspace.id);
    expect(units.map((unit) => unit.number)).toEqual(['101']);
    expect(units[0].building.name).toBe('Block A');
  });

  it('refuses a duplicate number in the same building', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const building = await createBuildingIn(workspace.id);
    await createUnit(workspace.id, unitInput(building.id));

    await expect(createUnit(workspace.id, unitInput(building.id))).rejects.toThrow(
      'This building already has a unit with this number.',
    );
  });

  it('allows the same number in another building', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const blockA = await createBuildingIn(workspace.id, 'Block A');
    const blockB = await createBuildingIn(workspace.id, 'Block B');
    await createUnit(workspace.id, unitInput(blockA.id));

    await createUnit(workspace.id, unitInput(blockB.id));

    const units = await listUnits(workspace.id);
    expect(units).toHaveLength(2);
  });

  it('refuses a building from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherBuilding = await createBuildingIn(other.workspace.id);

    await expect(createUnit(mine.workspace.id, unitInput(otherBuilding.id))).rejects.toThrow(
      'Building not found.',
    );
  });
});

describe('updateUnit', () => {
  it('changes the unit details', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const building = await createBuildingIn(workspace.id);
    const unit = await createUnit(workspace.id, unitInput(building.id));

    await updateUnit(workspace.id, unit.id, { ...unitInput(building.id), floor: 4, areaSqm: 150 });

    const updated = await prisma.unit.findUniqueOrThrow({ where: { id: unit.id } });
    expect(updated.floor).toBe(4);
    expect(updated.areaSqm).toBe(150);
  });

  it('refuses a unit from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const myBuilding = await createBuildingIn(mine.workspace.id);
    const otherBuilding = await createBuildingIn(other.workspace.id);
    const otherUnit = await createUnit(other.workspace.id, unitInput(otherBuilding.id));

    await expect(
      updateUnit(mine.workspace.id, otherUnit.id, unitInput(myBuilding.id)),
    ).rejects.toThrow('Unit not found.');
  });
});

describe('getUnit', () => {
  it('returns null for a unit from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherBuilding = await createBuildingIn(other.workspace.id);
    const otherUnit = await createUnit(other.workspace.id, unitInput(otherBuilding.id));

    expect(await getUnit(mine.workspace.id, otherUnit.id)).toBeNull();
  });
});
