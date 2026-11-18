import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { createWorkspace, getMembership, listWorkspacesForUser } from '@/server/services/workspace';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

describe('createWorkspace', () => {
  it('makes the creator an admin', async () => {
    const user = await createUser('creator@test.com');

    const workspace = await createWorkspace(user.id, { name: 'Nile Tower' });

    const membership = await getMembership(workspace.id, user.id);
    expect(membership?.role).toBe('ADMIN');
  });

  it('creates a main building with the workspace', async () => {
    const user = await createUser('creator@test.com');

    const workspace = await createWorkspace(user.id, { name: 'Nile Tower' });

    const buildings = await prisma.building.findMany({ where: { workspaceId: workspace.id } });
    expect(buildings.map((building) => building.name)).toEqual(['Main building']);
  });

  it('names the first building in the language it is given', async () => {
    const user = await createUser('creator@test.com');

    const workspace = await createWorkspace(user.id, { name: 'برج النيل' }, 'المبنى الرئيسي');

    const buildings = await prisma.building.findMany({ where: { workspaceId: workspace.id } });
    expect(buildings.map((building) => building.name)).toEqual(['المبنى الرئيسي']);
  });

  it('keeps the spot picked on the map next to the address', async () => {
    const user = await createUser('creator@test.com');

    const workspace = await createWorkspace(user.id, {
      name: 'Nile Tower',
      address: 'Tahrir Street, Dokki, Giza',
      latitude: 30.0459,
      longitude: 31.2243,
    });

    const saved = await prisma.workspace.findUniqueOrThrow({ where: { id: workspace.id } });
    expect(saved).toMatchObject({ latitude: 30.0459, longitude: 31.2243 });
  });
});

describe('listWorkspacesForUser', () => {
  it('returns only the workspaces the user belongs to', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    await createWorkspaceWithAdmin('stranger@test.com');

    const workspaces = await listWorkspacesForUser(mine.admin.id);

    expect(workspaces.map((workspace) => workspace.id)).toEqual([mine.workspace.id]);
  });

  it('includes workspaces where the user was added as a member', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const { user } = await addMember(workspace.id, 'resident@test.com');

    const workspaces = await listWorkspacesForUser(user.id);

    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].members[0].role).toBe('RESIDENT');
  });
});

describe('getMembership', () => {
  it('returns null for a user who is not a member', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const stranger = await createUser('stranger@test.com');

    const membership = await getMembership(workspace.id, stranger.id);

    expect(membership).toBeNull();
  });
});
