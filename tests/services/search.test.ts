import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { searchWorkspace } from '@/server/search';
import { createMaintenanceRequest } from '@/server/services/maintenance';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.findFirstOrThrow({ where: { workspaceId: workspace.id } });
  const [mine, neighbor] = await Promise.all(
    ['A-301', 'A-302'].map((number) =>
      prisma.unit.create({
        data: {
          workspaceId: workspace.id,
          buildingId: building.id,
          number,
          floor: 3,
          areaSqm: 100,
        },
      }),
    ),
  );
  const { user: resident } = await addMember(workspace.id, 'laila@test.com');
  await prisma.unitResident.create({
    data: { unitId: mine.id, userId: resident.id, type: 'OWNER' },
  });

  const residentActor = { userId: resident.id, role: 'RESIDENT' as const };
  const adminActor = { userId: admin.id, role: 'ADMIN' as const };
  await createMaintenanceRequest(workspace.id, residentActor, {
    title: 'A-301 leak',
    description: 'Ceiling',
    priority: 'NORMAL',
    unitId: mine.id,
  });
  await createMaintenanceRequest(workspace.id, adminActor, {
    title: 'A-302 leak',
    description: 'Ceiling',
    priority: 'NORMAL',
    unitId: neighbor.id,
  });
  return { workspace, residentActor, adminActor };
}

describe('searchWorkspace', () => {
  it('shows a resident only their own units, visible requests and no people', async () => {
    const { workspace, residentActor } = await setup();

    const results = await searchWorkspace(workspace.id, residentActor, 'a-30');

    expect(results?.units.map((unit) => unit.number)).toEqual(['A-301']);
    expect(results?.requests.map((request) => request.title)).toEqual(['A-301 leak']);
    expect(results?.people).toEqual([]);
  });

  it('shows an admin every unit, request and matching member', async () => {
    const { workspace, adminActor } = await setup();

    const results = await searchWorkspace(workspace.id, adminActor, 'a-30');
    const people = await searchWorkspace(workspace.id, adminActor, 'laila');

    expect(results?.units).toHaveLength(2);
    expect(results?.requests).toHaveLength(2);
    expect(people?.people.map((member) => member.user.email)).toEqual(['laila@test.com']);
  });

  it('ignores queries that are too short', async () => {
    const { workspace, adminActor } = await setup();

    expect(await searchWorkspace(workspace.id, adminActor, ' a ')).toBeNull();
  });
});
