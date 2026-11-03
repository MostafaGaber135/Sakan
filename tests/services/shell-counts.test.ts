import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { countMembers } from '@/server/services/member';
import { countUnits } from '@/server/services/unit';
import { countOpenPolls } from '@/server/services/poll';
import { countActiveRequests, type MaintenanceActor } from '@/server/services/maintenance';
import { listUserUnitsByWorkspace } from '@/server/services/resident';
import { listWorkspacesForUser } from '@/server/services/workspace';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

const NOW = new Date('2026-10-31T12:00:00Z');

beforeEach(async () => {
  await resetDatabase();
});

async function createUnit(workspaceId: string, number: string) {
  const building = await prisma.building.findFirstOrThrow({ where: { workspaceId } });
  return prisma.unit.create({
    data: { workspaceId, buildingId: building.id, number, floor: 1, areaSqm: 100 },
  });
}

describe('workspace counts', () => {
  it('counts members and units of one workspace only', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other@test.com');
    await addMember(workspace.id, 'resident@test.com');
    await createUnit(workspace.id, 'A-101');
    await createUnit(other.workspace.id, 'B-101');

    expect(await countMembers(workspace.id)).toBe(2);
    expect(await countUnits(workspace.id)).toBe(1);
  });

  it('counts polls that are still open', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const poll = (closesAt: Date, closedAt: Date | null = null) =>
      prisma.poll.create({
        data: {
          workspaceId: workspace.id,
          createdById: admin.id,
          question: 'Paint?',
          closesAt,
          closedAt,
        },
      });
    await poll(new Date('2026-11-15T00:00:00Z'));
    await poll(new Date('2026-10-01T00:00:00Z'));
    await poll(new Date('2026-11-20T00:00:00Z'), new Date('2026-10-30T00:00:00Z'));

    expect(await countOpenPolls(workspace.id, NOW)).toBe(1);
  });
});

describe('countActiveRequests', () => {
  it('counts open and in-progress requests the actor can see', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const { user: staff } = await addMember(workspace.id, 'staff@test.com', 'STAFF');
    const request = (status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED', assignedToId?: string) =>
      prisma.maintenanceRequest.create({
        data: {
          workspaceId: workspace.id,
          title: 'Leak',
          description: 'Water',
          status,
          createdById: admin.id,
          assignedToId,
        },
      });
    await request('OPEN');
    await request('IN_PROGRESS', staff.id);
    await request('RESOLVED', staff.id);

    const adminActor: MaintenanceActor = { userId: admin.id, role: 'ADMIN' };
    const staffActor: MaintenanceActor = { userId: staff.id, role: 'STAFF' };

    expect(await countActiveRequests(workspace.id, adminActor)).toBe(2);
    expect(await countActiveRequests(workspace.id, staffActor, { assignedToActor: true })).toBe(1);
  });
});

describe('listUserUnitsByWorkspace', () => {
  it('groups the active units of a user by workspace', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const unit = await createUnit(workspace.id, 'A-301');
    const movedOut = await createUnit(workspace.id, 'A-302');
    await prisma.unitResident.create({
      data: { unitId: unit.id, userId: admin.id, type: 'OWNER' },
    });
    await prisma.unitResident.create({
      data: { unitId: movedOut.id, userId: admin.id, type: 'TENANT', endDate: NOW },
    });

    const byWorkspace = await listUserUnitsByWorkspace(admin.id);

    expect(byWorkspace.get(workspace.id)).toEqual([{ id: unit.id, number: 'A-301' }]);
  });
});

describe('listWorkspacesForUser', () => {
  it('includes the unit and building counts', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await createUnit(workspace.id, 'A-101');

    const [listed] = await listWorkspacesForUser(admin.id);

    expect(listed._count).toEqual({ units: 1, buildings: 1 });
  });
});
