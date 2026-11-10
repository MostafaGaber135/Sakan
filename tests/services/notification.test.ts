import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notifyMaintenance,
} from '@/server/services/notification';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function setup() {
  const { workspace, admin } = await createWorkspaceWithAdmin();
  const { user: staff } = await addMember(workspace.id, 'staff@test.com', 'STAFF');
  const { user: resident } = await addMember(workspace.id, 'resident@test.com');
  const { user: treasurer } = await addMember(workspace.id, 'treasurer@test.com', 'TREASURER');
  const request = await prisma.maintenanceRequest.create({
    data: {
      workspaceId: workspace.id,
      title: 'Leak in the lobby',
      description: 'Water on the floor',
      createdById: resident.id,
    },
  });
  return { workspace, admin, staff, resident, treasurer, request };
}

const recipientsOf = async (requestId: string) =>
  (await prisma.notification.findMany({ where: { requestId }, select: { userId: true } }))
    .map((notification) => notification.userId)
    .sort();

describe('notifyMaintenance', () => {
  it('tells admins and staff about a new request, not the treasurer or the reporter', async () => {
    const { workspace, admin, staff, resident, request } = await setup();

    const created = await notifyMaintenance({
      workspaceId: workspace.id,
      requestId: request.id,
      actorId: resident.id,
      event: { type: 'MAINTENANCE_REPORTED' },
    });

    expect(created).toBe(2);
    expect(await recipientsOf(request.id)).toEqual([admin.id, staff.id].sort());
    const [notification] = await listNotifications(admin.id);
    expect(notification.title).toBe('resident reported “Leak in the lobby”');
  });

  it('tells the reporter when an admin changes the status', async () => {
    const { workspace, admin, resident, request } = await setup();

    await notifyMaintenance({
      workspaceId: workspace.id,
      requestId: request.id,
      actorId: admin.id,
      event: { type: 'MAINTENANCE_STATUS', status: 'RESOLVED' },
    });

    expect(await recipientsOf(request.id)).toEqual([resident.id]);
  });

  it('ignores a request from another workspace', async () => {
    const { admin, request } = await setup();
    const other = await createWorkspaceWithAdmin('other@test.com');

    const created = await notifyMaintenance({
      workspaceId: other.workspace.id,
      requestId: request.id,
      actorId: admin.id,
      event: { type: 'MAINTENANCE_COMMENT' },
    });

    expect(created).toBe(0);
  });
});

describe('reading notifications', () => {
  async function notifyAdmin() {
    const context = await setup();
    await notifyMaintenance({
      workspaceId: context.workspace.id,
      requestId: context.request.id,
      actorId: context.resident.id,
      event: { type: 'MAINTENANCE_REPORTED' },
    });
    const [notification] = await listNotifications(context.admin.id);
    return { ...context, notification };
  }

  it('counts unread and marks one as read', async () => {
    const { admin, notification } = await notifyAdmin();
    expect(await countUnreadNotifications(admin.id)).toBe(1);

    const opened = await markNotificationRead(admin.id, notification.id);

    expect(opened?.requestId).toBe(notification.requestId);
    expect(await countUnreadNotifications(admin.id)).toBe(0);
  });

  it("does not let someone open another person's notification", async () => {
    const { treasurer, notification } = await notifyAdmin();

    expect(await markNotificationRead(treasurer.id, notification.id)).toBeNull();
  });

  it('hides notifications from a workspace the person has left', async () => {
    const { admin, workspace } = await notifyAdmin();
    await prisma.member.deleteMany({ where: { workspaceId: workspace.id, userId: admin.id } });

    expect(await listNotifications(admin.id)).toEqual([]);
    expect(await countUnreadNotifications(admin.id)).toBe(0);
  });

  it('marks everything read at once', async () => {
    const { admin } = await notifyAdmin();

    expect(await markAllNotificationsRead(admin.id)).toBe(1);
    expect(await countUnreadNotifications(admin.id)).toBe(0);
  });
});
