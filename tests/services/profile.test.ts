import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/server/db';
import { deleteFile, storeFile } from '@/server/storage';
import {
  getAvatarUrl,
  isAwaitingVerification,
  deleteAccount,
  DELETED_USER_NAME,
  getPasswordChangedAt,
  getViewableAvatar,
  listSoleAdminWorkspaces,
  listUserSessions,
  ProfileError,
  deleteAvatar,
  revokeUserSession,
  updateAvatar,
  updateUserName,
} from '@/server/services/profile';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

vi.mock('@/server/storage', () => ({
  storeFile: vi.fn(async (pathname: string) => pathname),
  readFile: vi.fn(),
  deleteFile: vi.fn(async () => undefined),
}));

beforeEach(async () => {
  await resetDatabase();
  vi.mocked(storeFile).mockClear();
  vi.mocked(deleteFile).mockClear();
});

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngBytes(size = 64) {
  const bytes = new Uint8Array(size);
  bytes.set(PNG_SIGNATURE);
  return bytes;
}

async function createSession(userId: string, token: string) {
  return prisma.session.create({
    data: { userId, token, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  });
}

describe('updateUserName', () => {
  it('saves the trimmed name', async () => {
    const user = await createUser('user@test.com');

    await updateUserName(user.id, '  Mostafa Gaber  ');

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.name).toBe('Mostafa Gaber');
  });
});

describe('updateAvatar', () => {
  it('stores the photo privately under the user and links it', async () => {
    const user = await createUser('user@test.com');

    await updateAvatar(user.id, pngBytes());

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.avatarPathname).toMatch(new RegExp(`^avatars/${user.id}/.+\\.png$`));
    expect(storeFile).toHaveBeenCalledWith(
      updated.avatarPathname,
      expect.any(Uint8Array),
      'image/png',
    );
    expect(getAvatarUrl(updated)).toBe(
      `/api/users/${user.id}/avatar?v=${updated.updatedAt.getTime()}`,
    );
  });

  it('deletes the old photo when a new one replaces it', async () => {
    const user = await createUser('user@test.com');
    await updateAvatar(user.id, pngBytes());
    const first = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    await updateAvatar(user.id, pngBytes());

    expect(deleteFile).toHaveBeenCalledWith(first.avatarPathname);
  });

  it('refuses a file that is not an image and never uploads it', async () => {
    const user = await createUser('user@test.com');

    await expect(updateAvatar(user.id, new TextEncoder().encode('<svg></svg>'))).rejects.toThrow(
      ProfileError,
    );
    expect(storeFile).not.toHaveBeenCalled();
  });

  it('refuses an image larger than the limit', async () => {
    const user = await createUser('user@test.com');

    await expect(updateAvatar(user.id, pngBytes(4 * 1024 * 1024 + 1))).rejects.toThrow(
      'The image must be 4 MB or smaller.',
    );
  });
});

describe('deleteAvatar', () => {
  it('unlinks and deletes the photo', async () => {
    const user = await createUser('user@test.com');
    await updateAvatar(user.id, pngBytes());
    const withPhoto = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    await deleteAvatar(user.id);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.avatarPathname).toBeNull();
    expect(getAvatarUrl(updated)).toBeNull();
    expect(deleteFile).toHaveBeenCalledWith(withPhoto.avatarPathname);
  });
});

describe('getViewableAvatar', () => {
  it('shows the photo to the user and to members of the same workspace only', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const { user: neighbor } = await addMember(workspace.id, 'neighbor@test.com');
    const stranger = await createUser('stranger@test.com');
    await updateAvatar(admin.id, pngBytes());

    expect(await getViewableAvatar(admin.id, admin.id)).not.toBeNull();
    expect(await getViewableAvatar(neighbor.id, admin.id)).not.toBeNull();
    expect(await getViewableAvatar(stranger.id, admin.id)).toBeNull();
  });
});

describe('sessions', () => {
  it('lists only the active sessions of the user', async () => {
    const user = await createUser('user@test.com');
    const other = await createUser('other@test.com');
    await createSession(user.id, 'token-1');
    await createSession(other.id, 'token-2');
    await prisma.session.create({
      data: { userId: user.id, token: 'expired', expiresAt: new Date(Date.now() - 1000) },
    });

    const sessions = await listUserSessions(user.id);

    expect(sessions).toHaveLength(1);
    expect(sessions[0]).not.toHaveProperty('token');
  });

  it('revokes a session of the user', async () => {
    const user = await createUser('user@test.com');
    const session = await createSession(user.id, 'token-1');

    await revokeUserSession(user.id, session.id);

    expect(await prisma.session.findUnique({ where: { id: session.id } })).toBeNull();
  });

  it('refuses to revoke a session of another user', async () => {
    const user = await createUser('user@test.com');
    const other = await createUser('other@test.com');
    const session = await createSession(other.id, 'token-1');

    await expect(revokeUserSession(user.id, session.id)).rejects.toThrow('Session not found.');
    expect(await prisma.session.findUnique({ where: { id: session.id } })).not.toBeNull();
  });
});

describe('deleteAccount', () => {
  async function setupResident() {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const { user } = await addMember(workspace.id, 'resident@test.com');
    const building = await prisma.building.create({
      data: { workspaceId: workspace.id, name: 'B' },
    });
    const unit = await prisma.unit.create({
      data: {
        workspaceId: workspace.id,
        buildingId: building.id,
        number: '1',
        floor: 1,
        areaSqm: 100,
      },
    });
    await prisma.unitResident.create({
      data: { unitId: unit.id, userId: user.id, type: 'OWNER', isRepresentative: true },
    });
    return { workspace, admin, user, unit };
  }

  it('removes the personal data but keeps the user row for the records', async () => {
    const { workspace, admin, user, unit } = await setupResident();
    await prisma.ledgerEntry.create({
      data: {
        workspaceId: workspace.id,
        unitId: unit.id,
        type: 'PAYMENT',
        amountPiasters: -10000,
        description: 'Payment',
        createdById: user.id,
      },
    });
    await createSession(user.id, 'token-1');
    await updateAvatar(user.id, pngBytes());
    const withPhoto = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    await deleteAccount(user.id);

    const deleted = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(deleted.name).toBe(DELETED_USER_NAME);
    expect(deleted.email).toBe(`deleted-${user.id}@deleted.invalid`);
    expect(deleted.avatarPathname).toBeNull();
    expect(deleteFile).toHaveBeenCalledWith(withPhoto.avatarPathname);
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.member.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.ledgerEntry.count({ where: { createdById: user.id } })).toBe(1);

    const residency = await prisma.unitResident.findFirstOrThrow({ where: { userId: user.id } });
    expect(residency.endDate).not.toBeNull();
    expect(residency.isRepresentative).toBe(false);

    expect(await prisma.member.count({ where: { userId: admin.id } })).toBe(1);
  });

  it('stops sending browser notifications to the deleted account', async () => {
    const { workspace, user } = await setupResident();
    const { user: neighbour } = await addMember(workspace.id, 'neighbour@test.com');
    for (const [userId, endpoint] of [
      [user.id, 'https://fcm.googleapis.com/fcm/send/phone'],
      [user.id, 'https://updates.push.services.mozilla.com/wpush/v2/laptop'],
      [neighbour.id, 'https://fcm.googleapis.com/fcm/send/neighbour'],
    ]) {
      await prisma.pushSubscription.create({
        data: { userId, endpoint, p256dh: 'key', auth: 'secret' },
      });
    }

    await deleteAccount(user.id);

    expect(await prisma.pushSubscription.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.pushSubscription.count({ where: { userId: neighbour.id } })).toBe(1);
  });

  it('lets the email be used again for a new account', async () => {
    const { user } = await setupResident();

    await deleteAccount(user.id);

    await expect(createUser('resident@test.com')).resolves.toBeDefined();
  });

  it('refuses when the user is the last admin of a workspace', async () => {
    const { admin } = await createWorkspaceWithAdmin();
    await prisma.pushSubscription.create({
      data: {
        userId: admin.id,
        endpoint: 'https://fcm.googleapis.com/fcm/send/admin',
        p256dh: 'key',
        auth: 'secret',
      },
    });

    await expect(deleteAccount(admin.id)).rejects.toThrow(
      'You are the last admin of Test Building. Make another member an admin first.',
    );

    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: admin.id } });
    expect(unchanged.email).toBe('admin@test.com');
    expect(await prisma.pushSubscription.count({ where: { userId: admin.id } })).toBe(1);
  });

  it('allows an admin to leave when another admin exists', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await addMember(workspace.id, 'second-admin@test.com', 'ADMIN');

    await deleteAccount(admin.id);

    expect(await prisma.member.count({ where: { workspaceId: workspace.id, role: 'ADMIN' } })).toBe(
      1,
    );
  });
});

describe('account facts for the profile page', () => {
  it('lists only the workspaces where the user is the single admin', async () => {
    const { workspace: solo, admin } = await createWorkspaceWithAdmin();
    const shared = await createWorkspaceWithAdmin('other-admin@test.com');
    await prisma.member.create({
      data: { workspaceId: shared.workspace.id, userId: admin.id, role: 'ADMIN' },
    });

    expect(await listSoleAdminWorkspaces(admin.id)).toEqual([{ id: solo.id, name: solo.name }]);
  });

  it('reads when the password was last changed', async () => {
    const user = await createUser('pw@test.com');
    expect(await getPasswordChangedAt(user.id)).toBeNull();

    const changedAt = new Date('2026-08-12T10:00:00Z');
    await prisma.account.create({
      data: { userId: user.id, accountId: user.id, providerId: 'credential', updatedAt: changedAt },
    });

    expect(await getPasswordChangedAt(user.id)).toEqual(changedAt);
  });
});

describe('isAwaitingVerification', () => {
  it('is true only for an existing account whose email is not confirmed yet', async () => {
    const user = await createUser('new@test.com');

    expect(await isAwaitingVerification('New@Test.com')).toBe(true);

    await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    expect(await isAwaitingVerification('new@test.com')).toBe(false);
    expect(await isAwaitingVerification('nobody@test.com')).toBe(false);
  });
});
