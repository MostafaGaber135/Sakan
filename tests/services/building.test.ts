import { beforeEach, describe, expect, it } from 'vitest';
import { createBuilding, listBuildings } from '@/server/services/building';
import { createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

describe('createBuilding', () => {
  it('adds a building to the workspace', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await createBuilding(workspace.id, { name: 'Block B' });

    const buildings = await listBuildings(workspace.id);
    expect(buildings.map((building) => building.name)).toEqual(['Main building', 'Block B']);
  });

  it('refuses a duplicate name in the same workspace', async () => {
    const { workspace } = await createWorkspaceWithAdmin();

    await expect(createBuilding(workspace.id, { name: 'Main building' })).rejects.toThrow(
      'A building with this name already exists.',
    );
  });

  it('allows the same name in another workspace', async () => {
    await createWorkspaceWithAdmin('first@test.com');
    const second = await createWorkspaceWithAdmin('second@test.com');

    await expect(createBuilding(second.workspace.id, { name: 'Block B' })).resolves.toBeDefined();
  });
});
