import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  countPinned,
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncementRecipients,
  listAnnouncements,
  MAX_PINNED,
  updateAnnouncementPin,
  updateAnnouncement,
} from '@/server/services/announcement';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

async function post(workspaceId: string, adminId: string, title: string) {
  return createAnnouncement(workspaceId, adminId, { title, body: `${title} details` });
}

describe('listAnnouncements', () => {
  it('shows the newest first', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await post(workspace.id, admin.id, 'Older');
    await post(workspace.id, admin.id, 'Newer');

    const announcements = await listAnnouncements(workspace.id);

    expect(announcements.map((announcement) => announcement.title)).toEqual(['Newer', 'Older']);
  });

  it('shows pinned announcements before newer ones', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const important = await post(workspace.id, admin.id, 'Important');
    await post(workspace.id, admin.id, 'Newer');
    await updateAnnouncementPin(workspace.id, important.id, true);

    const announcements = await listAnnouncements(workspace.id);

    expect(announcements.map((announcement) => announcement.title)).toEqual(['Important', 'Newer']);
  });

  it('can return only the pinned ones', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const important = await post(workspace.id, admin.id, 'Important');
    await post(workspace.id, admin.id, 'Normal');
    await updateAnnouncementPin(workspace.id, important.id, true);

    const pinned = await listAnnouncements(workspace.id, { pinnedOnly: true });

    expect(pinned.map((announcement) => announcement.title)).toEqual(['Important']);
  });
});

describe('updateAnnouncement and deleteAnnouncement', () => {
  it('updates the title and body', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcement = await post(workspace.id, admin.id, 'Water cut');

    await updateAnnouncement(workspace.id, announcement.id, {
      title: 'Water cut moved',
      body: 'Now on Friday.',
    });

    const updated = await prisma.announcement.findUniqueOrThrow({ where: { id: announcement.id } });
    expect(updated.title).toBe('Water cut moved');
  });

  it('deletes the announcement', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcement = await post(workspace.id, admin.id, 'Mistake');

    await deleteAnnouncement(workspace.id, announcement.id);

    expect(await listAnnouncements(workspace.id)).toEqual([]);
  });

  it('refuses to change or delete an announcement from another workspace', async () => {
    const mine = await createWorkspaceWithAdmin('me@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    const theirs = await post(other.workspace.id, other.admin.id, 'Theirs');

    await expect(
      updateAnnouncement(mine.workspace.id, theirs.id, { title: 'Hacked', body: 'Hacked' }),
    ).rejects.toThrow('Announcement not found.');
    await expect(deleteAnnouncement(mine.workspace.id, theirs.id)).rejects.toThrow(
      'Announcement not found.',
    );
    expect(await listAnnouncements(other.workspace.id)).toHaveLength(1);
  });
});

describe('updateAnnouncementPin', () => {
  async function postMany(workspaceId: string, adminId: string, count: number) {
    const announcements = [];
    for (let index = 1; index <= count; index += 1) {
      announcements.push(await post(workspaceId, adminId, `Announcement ${index}`));
    }
    return announcements;
  }

  it(`refuses to pin more than ${MAX_PINNED}`, async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcements = await postMany(workspace.id, admin.id, MAX_PINNED + 1);
    for (const announcement of announcements.slice(0, MAX_PINNED)) {
      await updateAnnouncementPin(workspace.id, announcement.id, true);
    }

    await expect(
      updateAnnouncementPin(workspace.id, announcements[MAX_PINNED].id, true),
    ).rejects.toThrow(`You can pin up to ${MAX_PINNED} announcements.`);
  });

  it('allows pinning again after unpinning one', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcements = await postMany(workspace.id, admin.id, MAX_PINNED + 1);
    for (const announcement of announcements.slice(0, MAX_PINNED)) {
      await updateAnnouncementPin(workspace.id, announcement.id, true);
    }

    await updateAnnouncementPin(workspace.id, announcements[0].id, false);
    await updateAnnouncementPin(workspace.id, announcements[MAX_PINNED].id, true);

    const pinned = await listAnnouncements(workspace.id, { pinnedOnly: true });
    expect(pinned).toHaveLength(MAX_PINNED);
  });

  it('does nothing when pinning an announcement that is already pinned at the limit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcements = await postMany(workspace.id, admin.id, MAX_PINNED);
    for (const announcement of announcements) {
      await updateAnnouncementPin(workspace.id, announcement.id, true);
    }

    await expect(
      updateAnnouncementPin(workspace.id, announcements[0].id, true),
    ).resolves.toBeUndefined();
  });

  it('never goes over the limit when two admins pin at the same time', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const announcements = await postMany(workspace.id, admin.id, MAX_PINNED + 1);
    for (const announcement of announcements.slice(0, MAX_PINNED - 1)) {
      await updateAnnouncementPin(workspace.id, announcement.id, true);
    }

    await Promise.allSettled([
      updateAnnouncementPin(workspace.id, announcements[MAX_PINNED - 1].id, true),
      updateAnnouncementPin(workspace.id, announcements[MAX_PINNED].id, true),
    ]);

    const pinned = await listAnnouncements(workspace.id, { pinnedOnly: true });
    expect(pinned).toHaveLength(MAX_PINNED);
  });
});

describe('createAnnouncement with a pin', () => {
  it('pins on create while there is room and refuses past the limit', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    for (let index = 0; index < MAX_PINNED; index += 1) {
      await createAnnouncement(workspace.id, admin.id, {
        title: `Pinned ${index}`,
        body: 'Body',
        pinned: true,
      });
    }

    expect(await countPinned(workspace.id)).toBe(MAX_PINNED);
    await expect(
      createAnnouncement(workspace.id, admin.id, { title: 'One more', body: 'Body', pinned: true }),
    ).rejects.toThrow(`You can pin up to ${MAX_PINNED} announcements.`);
    expect(await prisma.announcement.count({ where: { workspaceId: workspace.id } })).toBe(
      MAX_PINNED,
    );
  });
});

describe('listAnnouncementRecipients', () => {
  it('emails every member except the author, in this workspace only', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    await addMember(workspace.id, 'resident@test.com');
    const other = await createWorkspaceWithAdmin('other@test.com');
    await addMember(other.workspace.id, 'stranger@test.com');

    const recipients = await listAnnouncementRecipients(workspace.id, admin.id);

    expect(recipients.map((recipient) => recipient.email)).toEqual(['resident@test.com']);
  });
});
