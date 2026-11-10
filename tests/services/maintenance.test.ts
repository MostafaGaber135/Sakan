import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  createMaintenanceComment,
  assignMaintenanceRequest,
  updateMaintenanceStatus,
  createMaintenanceRequest,
  getMaintenanceRequest,
  listActiveRequests,
  listAssignees,
  listMaintenanceRequests,
  toggleCommentReaction,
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
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '101',
      floor: 1,
      areaSqm: 120,
    },
  });
  const otherUnit = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '102',
      floor: 1,
      areaSqm: 120,
    },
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
  return {
    title,
    description: 'Water is dripping from the ceiling.',
    priority: 'NORMAL' as const,
    unitId,
  };
}

describe('createMaintenanceRequest', () => {
  it('lets a resident report a problem in their own unit', async () => {
    const { workspace, unit, actors } = await setup();

    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    expect(request.status).toBe('OPEN');
    expect(request.createdById).toBe(actors.resident.userId);
  });

  it('refuses a unit the resident does not live in', async () => {
    const { workspace, otherUnit, actors } = await setup();

    await expect(
      createMaintenanceRequest(workspace.id, actors.resident, requestInput(otherUnit.id)),
    ).rejects.toThrow('You can only report problems in your own unit.');
  });

  it('lets any member report a problem in a common area', async () => {
    const { workspace, actors } = await setup();

    const request = await createMaintenanceRequest(
      workspace.id,
      actors.neighbor,
      requestInput(null, 'Elevator stuck'),
    );

    expect(request.unitId).toBeNull();
  });

  it('lets the admin report a problem in any unit', async () => {
    const { workspace, otherUnit, actors } = await setup();

    const request = await createMaintenanceRequest(
      workspace.id,
      actors.admin,
      requestInput(otherUnit.id),
    );

    expect(request.unitId).toBe(otherUnit.id);
  });

  it('refuses a unit from another workspace', async () => {
    const { workspace, actors } = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherBuilding = await prisma.building.create({
      data: { workspaceId: other.workspace.id, name: 'Far away' },
    });
    const farUnit = await prisma.unit.create({
      data: {
        workspaceId: other.workspace.id,
        buildingId: otherBuilding.id,
        number: '1',
        floor: 0,
        areaSqm: 90,
      },
    });

    await expect(
      createMaintenanceRequest(workspace.id, actors.admin, requestInput(farUnit.id)),
    ).rejects.toThrow('Unit not found.');
  });
});

describe('listMaintenanceRequests', () => {
  async function seedRequests() {
    const context = await setup();
    const { workspace, unit, otherUnit, actors } = context;
    await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id, 'Leak in 101'),
    );
    await createMaintenanceRequest(
      workspace.id,
      actors.neighbor,
      requestInput(otherUnit.id, 'Leak in 102'),
    );
    await createMaintenanceRequest(
      workspace.id,
      actors.neighbor,
      requestInput(null, 'Elevator stuck'),
    );
    return context;
  }

  it('shows a resident their own requests and common areas, but not a neighbor unit', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listMaintenanceRequests(workspace.id, actors.resident);

    expect(requests.map((request) => request.title).sort()).toEqual([
      'Elevator stuck',
      'Leak in 101',
    ]);
  });

  it('shows requests of the unit to everyone who lives in it', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listMaintenanceRequests(workspace.id, actors.housemate);

    expect(requests.map((request) => request.title).sort()).toEqual([
      'Elevator stuck',
      'Leak in 101',
    ]);
  });

  it('shows staff every request', async () => {
    const { workspace, actors } = await seedRequests();

    const requests = await listMaintenanceRequests(workspace.id, actors.staff);

    expect(requests).toHaveLength(3);
  });

  it('counts photos and people comments, but not status notes', async () => {
    const { workspace, actors } = await seedRequests();
    const [elevator] = await listMaintenanceRequests(workspace.id, actors.admin);
    await createMaintenanceComment(workspace.id, actors.neighbor, elevator.id, 'Still stuck.');
    await updateMaintenanceStatus(workspace.id, actors.admin, elevator.id, 'IN_PROGRESS', '');

    const [updated] = await listMaintenanceRequests(workspace.id, actors.admin);

    expect(updated.id).toBe(elevator.id);
    expect(updated._count).toEqual({ attachments: 0, comments: 1 });
  });
});

describe('listAssignees', () => {
  it('lists the staff and admins of the workspace only', async () => {
    const { workspace, actors } = await setup();
    await createWorkspaceWithAdmin('other@test.com');

    const assignees = await listAssignees(workspace.id);

    expect(assignees.map((person) => person.id).sort()).toEqual(
      [actors.admin.userId, actors.staff.userId].sort(),
    );
  });
});

describe('listActiveRequests', () => {
  it('lists what is assigned to staff and what concerns a resident, active only', async () => {
    const { workspace, unit, otherUnit, actors } = await setup();
    const leak = await createMaintenanceRequest(
      workspace.id,
      actors.housemate,
      requestInput(unit.id, 'Leak in 101'),
    );
    await createMaintenanceRequest(workspace.id, actors.neighbor, requestInput(otherUnit.id));
    await createMaintenanceRequest(workspace.id, actors.neighbor, requestInput(null, 'Lobby'));
    const cancelled = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(null, 'Cancelled one'),
    );
    await updateMaintenanceStatus(workspace.id, actors.resident, cancelled.id, 'CANCELLED', '');
    await assignMaintenanceRequest(workspace.id, actors.admin, leak.id, actors.staff.userId);

    const mine = await listActiveRequests(workspace.id, actors.resident.userId, 'mine');
    const assigned = await listActiveRequests(workspace.id, actors.staff.userId, 'assigned');

    expect(mine.map((request) => request.title)).toEqual(['Leak in 101']);
    expect(assigned.map((request) => request.id)).toEqual([leak.id]);
  });
});

describe('getMaintenanceRequest', () => {
  it('returns null for a request the member is not allowed to see', async () => {
    const { workspace, otherUnit, actors } = await setup();
    const hidden = await createMaintenanceRequest(
      workspace.id,
      actors.neighbor,
      requestInput(otherUnit.id),
    );

    expect(await getMaintenanceRequest(workspace.id, actors.resident, hidden.id)).toBeNull();
  });

  it('returns the request with its comments for someone who can see it', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    const found = await getMaintenanceRequest(workspace.id, actors.staff, request.id);

    expect(found?.title).toBe('Water leak');
    expect(found?.comments).toEqual([]);
  });
});

describe('assignMaintenanceRequest', () => {
  it('assigns the request to a staff member and records it', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    await assignMaintenanceRequest(workspace.id, actors.admin, request.id, actors.staff.userId);

    const found = await getMaintenanceRequest(workspace.id, actors.admin, request.id);
    expect(found?.assignedTo?.name).toBeDefined();
    expect(found?.comments.map((comment) => comment.body)).toEqual([
      expect.stringContaining('Assigned to'),
    ]);
  });

  it('refuses to assign a request to a resident', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    await expect(
      assignMaintenanceRequest(workspace.id, actors.admin, request.id, actors.neighbor.userId),
    ).rejects.toThrow('Choose a staff member.');
  });

  it('refuses when the one assigning is not an admin', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    await expect(
      assignMaintenanceRequest(workspace.id, actors.staff, request.id, actors.staff.userId),
    ).rejects.toThrow('Only an admin can assign requests.');
  });
});

describe('updateMaintenanceStatus', () => {
  async function assignedRequest() {
    const context = await setup();
    const { workspace, unit, actors } = context;
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );
    await assignMaintenanceRequest(workspace.id, actors.admin, request.id, actors.staff.userId);
    return { ...context, request };
  }

  it('follows the whole life of a request', async () => {
    const { workspace, request, actors } = await assignedRequest();

    await updateMaintenanceStatus(workspace.id, actors.staff, request.id, 'IN_PROGRESS', '');
    await updateMaintenanceStatus(
      workspace.id,
      actors.staff,
      request.id,
      'RESOLVED',
      'Replaced the pipe.',
    );
    await updateMaintenanceStatus(workspace.id, actors.resident, request.id, 'CLOSED', '');

    const found = await getMaintenanceRequest(workspace.id, actors.resident, request.id);
    expect(found?.status).toBe('CLOSED');
    expect(found?.resolvedAt).not.toBeNull();
    expect(found?.comments.map((comment) => comment.statusTo)).toEqual([
      null,
      'IN_PROGRESS',
      'RESOLVED',
      'CLOSED',
    ]);
  });

  it('does not let the staff member close the request', async () => {
    const { workspace, request, actors } = await assignedRequest();
    await updateMaintenanceStatus(workspace.id, actors.staff, request.id, 'IN_PROGRESS', '');
    await updateMaintenanceStatus(workspace.id, actors.staff, request.id, 'RESOLVED', '');

    await expect(
      updateMaintenanceStatus(workspace.id, actors.staff, request.id, 'CLOSED', ''),
    ).rejects.toThrow('You cannot move this request to that status.');
  });

  it('does not let the requester start their own request', async () => {
    const { workspace, request, actors } = await assignedRequest();

    await expect(
      updateMaintenanceStatus(workspace.id, actors.resident, request.id, 'IN_PROGRESS', ''),
    ).rejects.toThrow('You cannot move this request to that status.');
  });

  it('hides the request from a neighbor who tries to change it', async () => {
    const { workspace, request, actors } = await assignedRequest();

    await expect(
      updateMaintenanceStatus(workspace.id, actors.neighbor, request.id, 'CANCELLED', ''),
    ).rejects.toThrow('Request not found.');
  });

  it('refuses an admin of another workspace and leaves the request untouched', async () => {
    const { request } = await assignedRequest();
    const other = await createWorkspaceWithAdmin('other@test.com');
    const otherAdmin: MaintenanceActor = { userId: other.admin.id, role: 'ADMIN' };

    await expect(
      updateMaintenanceStatus(other.workspace.id, otherAdmin, request.id, 'CANCELLED', ''),
    ).rejects.toThrow('Request not found.');

    const stored = await prisma.maintenanceRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(stored.status).toBe('OPEN');
  });

  it('lets only one of two changes at the same time win', async () => {
    const { workspace, request, actors } = await assignedRequest();

    const results = await Promise.allSettled([
      updateMaintenanceStatus(workspace.id, actors.resident, request.id, 'CANCELLED', ''),
      updateMaintenanceStatus(workspace.id, actors.staff, request.id, 'IN_PROGRESS', ''),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  });
});

describe('createMaintenanceComment', () => {
  it('adds a comment that shows on the request', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );

    await createMaintenanceComment(
      workspace.id,
      actors.housemate,
      request.id,
      'It got worse at night.',
    );

    const found = await getMaintenanceRequest(workspace.id, actors.resident, request.id);
    expect(found?.comments.map((comment) => comment.body)).toEqual(['It got worse at night.']);
  });

  it('refuses comments on a cancelled request', async () => {
    const { workspace, unit, actors } = await setup();
    const request = await createMaintenanceRequest(
      workspace.id,
      actors.resident,
      requestInput(unit.id),
    );
    await updateMaintenanceStatus(workspace.id, actors.resident, request.id, 'CANCELLED', '');

    await expect(
      createMaintenanceComment(workspace.id, actors.resident, request.id, 'Never mind.'),
    ).rejects.toThrow('This request is closed.');
  });
});

describe('toggleCommentReaction', () => {
  async function commentOnUnitRequest() {
    const context = await setup();
    const request = await createMaintenanceRequest(
      context.workspace.id,
      context.actors.resident,
      requestInput(context.unit.id),
    );
    const comment = await createMaintenanceComment(
      context.workspace.id,
      context.actors.admin,
      request.id,
      'A plumber comes tomorrow.',
    );
    return { ...context, request, comment };
  }

  it('adds a reaction, then takes it back on the second tap', async () => {
    const { workspace, actors, request, comment } = await commentOnUnitRequest();

    expect(await toggleCommentReaction(workspace.id, actors.resident, comment.id, '👍')).toEqual({
      reacted: true,
    });
    const found = await getMaintenanceRequest(workspace.id, actors.resident, request.id);
    expect(found?.comments[0].reactions.map((reaction) => reaction.emoji)).toEqual(['👍']);

    expect(await toggleCommentReaction(workspace.id, actors.resident, comment.id, '👍')).toEqual({
      reacted: false,
    });
    expect(await prisma.commentReaction.count()).toBe(0);
  });

  it('refuses emojis that are not offered', async () => {
    const { workspace, actors, comment } = await commentOnUnitRequest();

    await expect(
      toggleCommentReaction(workspace.id, actors.resident, comment.id, '🍕'),
    ).rejects.toThrow('Pick one of the offered reactions.');
  });

  it("refuses a comment on a request the person can't see", async () => {
    const { workspace, actors, comment } = await commentOnUnitRequest();

    await expect(
      toggleCommentReaction(workspace.id, actors.neighbor, comment.id, '👍'),
    ).rejects.toThrow('Comment not found.');
  });

  it('refuses a comment from another workspace', async () => {
    const { actors, comment } = await commentOnUnitRequest();
    const other = await createWorkspaceWithAdmin('other@test.com');

    await expect(
      toggleCommentReaction(other.workspace.id, actors.admin, comment.id, '👍'),
    ).rejects.toThrow('Comment not found.');
  });
});
