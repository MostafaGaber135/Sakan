import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  createRequest,
  getRequest,
  listRequests,
  type MaintenanceActor,
} from '@/server/services/maintenance';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const unit = await prisma.unit.create({
    data: { workspaceId: workspace.id, buildingId: building.id, number: '101', floor: 1, areaSqm: 120 },
  });
  const otherUnit = await prisma.unit.create({
    data: { workspaceId: workspace.id, buildingId: building.id, number: '102', floor: 1, areaSqm: 120 },
  });

  const { user: resident } = await addMember(workspace.id, 'resident@test.com');
  const { user: housemate } = await addMember(workspace.id, 'housemate@test.com');
  const { user: neighbor } = await addMember(workspace.id, 'neighbor@test.com');
  const { user: staff } = await addMember(workspace.id, 'staff@test.com');
  await prisma.member.update({
    where: { workspaceId_userId: { workspaceId: workspace.id, userId: staff.id } },
    data: { role: 'STAFF' },
  });

  await prisma.unitResident.createMany({
    data: [
      { unitId: unit.id, userId: resident.id, type: 'OWNER' },
      { unitId: unit.id, userId: housemate.id, type: 'OWNER' },
      { unitId: otherUnit.id, userId: neighbor.id, type: 'TENANT' },
    ],
  });

  const actors = {
    admin: { userId: admin.id, role: 'ADMIN' },
    resident: { userId: resident.id, role: 'RESIDENT' },
    housemate: { userId: housemate.id, role: 'RESIDENT' },
    neighbor: { userId: neighbor.id, role: 'RESIDENT' },
    staff: { userId: staff.id, role: 'STAFF' },
  } satisfies Record<string, MaintenanceActor>;

  return { workspace, unit, otherUnit, actors };
}

function requestInput(unitId: string | null, title = 'Water leak') {
  return { title, description: 'Water is dripping from the ceiling.', priority: 'NORMAL' as const, unitId };
}

describe('createRequest', () => {
  it('lets a resident report a problem in their own unit', async () => {
    const { workspace, unit, actors } = await setup();

    const request = await createRequest(workspace.id, actors.resident, requestInput(unit.id));

    expect(request.status).toBe('OPEN');
    expect(request.createdById).toBe(actors.resident.userId);
  });

  it('refuses a unit the resident does not live in', async () => {
    const { workspace, otherUnit, actors } = await setup();

    await expect(
      createRequest(workspace.id, actors.resident, requestInput(otherUnit.id)),
    ).rejects.toThrow('You can only report problems in your own unit.');
  });

  it('lets any member report a problem in a common area', async () => {
    const { workspace, actors } = await setup();

    const request = await createRequest(workspace.id, actors.neighbor, requestInput(null, 'Elevator stuck'));

    expect(request.unitId).toBeNull();
  });

  it('lets the admin report a problem in any unit', async () => {
    const { workspace, otherUnit, actors } = await setup();

    const request = await createRequest(workspace.id, actors.admin, requestInput(otherUnit.id));

    expect(request.unitId).toBe(otherUnit.id);
  });

  it('refuses a unit from another workspace', async () => {
    const { workspace, actors } = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherBuilding = await prisma.building.create({
      data: { workspaceId: other.workspace.id, name: 'Far away' },
    });
    const farUnit = await prisma.unit.create({
      data: { workspaceId: other.workspace.id, buildingId: otherBuilding.id, number: '1', floor: 0, areaSqm: 90 },
    });

    await expect(
      createRequest(workspace.id, actors.admin, requestInput(farUnit.id)),
    ).rejects.toThrow('Unit not found.');
  });
});

describe('listRequests', () => {
  async function seedRequests() {
    const context = await setup();
    const { workspace, unit, otherUnit, actors } = context;
    await createRequest(workspace.id, actors.resident, requestInput(unit.id, 'Leak in 101'));
    await createRequest(workspace.id, actors.neighbor, requestInput(otherUnit.id, 'Leak in 102'));
    await createRequest(workspace.id, actors.neighbor, requestInput(null, 'Elevator stuck'));
    return context;
  }

  it('shows a resident their own requests and common areas, but not a neighbor unit', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listRequests(workspace.id, actors.resident);

    expect(requests.map((request) => request.title).sort()).toEqual([
      'Elevator stuck',
      'Leak in 101',
    ]);
  });

  it('shows requests of the unit to everyone who lives in it', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listRequests(workspace.id, actors.housemate);

    expect(requests.map((request) => request.title).sort()).toEqual([
      'Elevator stuck',
      'Leak in 101',
    ]);
  });

  it('shows staff every request', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listRequests(workspace.id, actors.staff);

    expect(requests).toHaveLength(3);
  });
});

describe('getRequest', () => {
  it('returns null for a request the member is not allowed to see', async () => {
    const { workspace, otherUnit, actors } = await setup();
    const hidden = await createRequest(workspace.id, actors.neighbor, requestInput(otherUnit.id));

    expect(await getRequest(workspace.id, actors.resident, hidden.id)).toBeNull();
  });

  it('returns the request with its comments for someone who can see it', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createRequest(workspace.id, actors.resident, requestInput(unit.id));

    const found = await getRequest(workspace.id, actors.staff, request.id);

    expect(found?.title).toBe('Water leak');
    expect(found?.comments).toEqual([]);
  });
});