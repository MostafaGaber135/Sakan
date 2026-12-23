import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { DEMO_ADMIN_ID, DEMO_RESIDENT_ID, DEMO_WORKSPACE_ID, demoEmail } from '@/lib/demo';
import { DemoConflictError, refreshDemo } from '@/server/demo/refresh';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAfter = (from: Date, days: number) => new Date(from.getTime() + days * DAY_MS);

/** A real building with a little of everything a refresh could touch by mistake. */
async function realBuilding() {
  const { workspace, admin } = await createWorkspaceWithAdmin('real-admin@test.com');
  const { user: neighbour } = await addMember(workspace.id, 'real-neighbour@test.com');
  const building = await prisma.building.create({
    data: { workspaceId: workspace.id, name: 'Block A' },
  });
  const unit = await prisma.unit.create({
    data: {
      workspaceId: workspace.id,
      buildingId: building.id,
      number: '1',
      floor: 0,
      areaSqm: 90,
    },
  });
  await prisma.ledgerEntry.create({
    data: {
      workspaceId: workspace.id,
      unitId: unit.id,
      type: 'CHARGE',
      amountPiasters: 40_000,
      period: '2026-12',
      description: 'Monthly fee 2026-12',
    },
  });
  await prisma.announcement.create({
    data: { workspaceId: workspace.id, title: 'Real', body: 'News', createdById: admin.id },
  });
  await prisma.session.create({
    data: { token: 'real-expired', userId: neighbour.id, expiresAt: new Date(Date.now() - DAY_MS) },
  });
  return { workspace, admin, neighbour };
}

/** Every row of one building, and its people's sessions, as plain JSON. */
async function snapshotOf(workspaceId: string) {
  const inWorkspace = { where: { workspaceId }, orderBy: { id: 'asc' as const } };
  const members = await prisma.member.findMany(inWorkspace);
  const userIds = members.map((member) => member.userId);
  return JSON.stringify({
    workspace: await prisma.workspace.findUnique({ where: { id: workspaceId } }),
    members,
    users: await prisma.user.findMany({ where: { id: { in: userIds } }, orderBy: { id: 'asc' } }),
    sessions: await prisma.session.findMany({
      where: { userId: { in: userIds } },
      orderBy: { id: 'asc' },
    }),
    buildings: await prisma.building.findMany(inWorkspace),
    units: await prisma.unit.findMany(inWorkspace),
    ledger: await prisma.ledgerEntry.findMany(inWorkspace),
    expenses: await prisma.expense.findMany(inWorkspace),
    announcements: await prisma.announcement.findMany(inWorkspace),
    polls: await prisma.poll.findMany(inWorkspace),
    requests: await prisma.maintenanceRequest.findMany(inWorkspace),
    chats: await prisma.conversation.findMany(inWorkspace),
    feePlan: await prisma.feePlan.findMany(inWorkspace),
  });
}

const demoLedger = () =>
  prisma.ledgerEntry.findMany({
    where: { workspaceId: DEMO_WORKSPACE_ID },
    orderBy: { id: 'asc' },
  });

beforeEach(async () => {
  await resetDatabase();
});

describe('refreshDemo', () => {
  it('refuses to create the building on a visit: only the seed script does', async () => {
    expect(await refreshDemo()).toBe('missing');
    expect(await prisma.workspace.count()).toBe(0);
  });

  it('builds a recent-looking building, scoped to the demo only', async () => {
    const now = new Date();

    expect(await refreshDemo({ create: true, now })).toBe('refreshed');

    const counts = {
      units: await prisma.unit.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
      ledger: await prisma.ledgerEntry.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
      expenses: await prisma.expense.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
      requests: await prisma.maintenanceRequest.count({
        where: { workspaceId: DEMO_WORKSPACE_ID },
      }),
      polls: await prisma.poll.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
      announcements: await prisma.announcement.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
      chats: await prisma.conversation.count({ where: { workspaceId: DEMO_WORKSPACE_ID } }),
    };
    expect(counts).toMatchObject({ units: 18, requests: 6, polls: 3, announcements: 4, chats: 4 });
    expect(counts.ledger).toBeGreaterThan(100);
    expect(counts.expenses).toBeGreaterThan(10);

    // Fresh-looking: the newest of everything is from the last few days, nothing is in the future.
    const newestMessage = await prisma.chatMessage.findFirstOrThrow({
      where: { conversation: { workspaceId: DEMO_WORKSPACE_ID } },
      orderBy: { createdAt: 'desc' },
    });
    const newestAnnouncement = await prisma.announcement.findFirstOrThrow({
      where: { workspaceId: DEMO_WORKSPACE_ID },
      orderBy: { createdAt: 'desc' },
    });
    for (const date of [newestMessage.createdAt, newestAnnouncement.createdAt]) {
      expect(date.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(now.getTime() - date.getTime()).toBeLessThan(3 * DAY_MS);
    }
    const period = now.toISOString().slice(0, 7);
    expect(
      await prisma.ledgerEntry.count({
        where: { workspaceId: DEMO_WORKSPACE_ID, type: 'CHARGE', period },
      }),
    ).toBe(18);

    const emails = await prisma.user.findMany({
      where: { id: { startsWith: 'demo-user-' } },
      select: { email: true },
    });
    expect(emails.every(({ email }) => email.endsWith('@demo.example.com'))).toBe(true);
  });

  it('is safe to run twice, and skips a visit while still fresh', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });
    const first = await snapshotOf(DEMO_WORKSPACE_ID);

    expect(await refreshDemo({ now: daysAfter(now, 0.5) })).toBe('fresh');
    expect(await snapshotOf(DEMO_WORKSPACE_ID)).toBe(first);

    expect(await refreshDemo({ create: true, force: true, now })).toBe('refreshed');
    expect(await demoLedger()).toHaveLength(JSON.parse(first).ledger.length);
  });

  it('a month later, only adds to the ledger and moves everything else forward', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });
    const before = await demoLedger();
    const later = daysAfter(now, 35);

    expect(await refreshDemo({ now: later })).toBe('refreshed');

    const after = await demoLedger();
    expect(after.length).toBeGreaterThan(before.length);
    // Every old entry is still there, byte for byte: nothing was updated or deleted.
    const byId = new Map(after.map((entry) => [entry.id, entry]));
    for (const entry of before) {
      expect(byId.get(entry.id)).toEqual(entry);
    }
    const newest = await prisma.announcement.findFirstOrThrow({
      where: { workspaceId: DEMO_WORKSPACE_ID },
      orderBy: { createdAt: 'desc' },
    });
    expect(later.getTime() - newest.createdAt.getTime()).toBeLessThan(3 * DAY_MS);
  });

  it('leaves another building exactly as it was', async () => {
    const { workspace } = await realBuilding();
    const before = await snapshotOf(workspace.id);

    await refreshDemo({ create: true, now: new Date() });
    await refreshDemo({ force: true, now: daysAfter(new Date(), 40) });

    expect(await snapshotOf(workspace.id)).toBe(before);
    expect(await prisma.session.count({ where: { token: 'real-expired' } })).toBe(1);
  });

  it('clears expired demo visits and keeps current ones', async () => {
    await refreshDemo({ create: true });
    await prisma.session.createMany({
      data: [
        { token: 'old', userId: DEMO_ADMIN_ID, expiresAt: new Date(Date.now() - 60_000) },
        { token: 'current', userId: DEMO_RESIDENT_ID, expiresAt: new Date(Date.now() + 60_000) },
      ],
    });

    await refreshDemo({ force: true });

    const left = await prisma.session.findMany({ select: { token: true } });
    expect(left.map(({ token }) => token)).toEqual(['current']);
  });

  it('lets only one visitor refresh at a time', { timeout: 120_000 }, async () => {
    await refreshDemo({ create: true });
    let release = () => {};
    let held = () => {};
    const holding = new Promise<void>((resolve) => (held = resolve));
    const holder = prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('sakan:demo-refresh'))`;
        held();
        await new Promise<void>((resolve) => (release = resolve));
      },
      // A slow pool must not make the holder give up before it takes the lock.
      { timeout: 60_000, maxWait: 30_000 },
    );
    // If the holder cannot start, fail now instead of waiting for a lock that never comes.
    await Promise.race([holding, holder]);

    try {
      expect(await refreshDemo({ force: true })).toBe('busy');
    } finally {
      release();
      await holder;
    }
    expect(await refreshDemo({ force: true })).toBe('refreshed');
  });

  it('writes nothing when a real account already uses a demo email', async () => {
    await createUser(demoEmail('admin'));

    await expect(refreshDemo({ create: true })).rejects.toBeInstanceOf(DemoConflictError);
    expect(await prisma.workspace.count()).toBe(0);
    expect(await prisma.user.count()).toBe(1);
  });

  it('writes nothing when a real account sits on a demo ID', async () => {
    await prisma.user.create({
      data: { id: DEMO_ADMIN_ID, name: 'Real', email: 'real@test.com' },
    });

    await expect(refreshDemo({ create: true })).rejects.toBeInstanceOf(DemoConflictError);
    expect(await prisma.workspace.count()).toBe(0);
  });

  it('writes nothing when a real account joined the demo building', async () => {
    await refreshDemo({ create: true });
    const before = await snapshotOf(DEMO_WORKSPACE_ID);
    const stranger = await createUser('stranger@test.com');
    await prisma.member.create({
      data: { workspaceId: DEMO_WORKSPACE_ID, userId: stranger.id, role: 'RESIDENT' },
    });

    await expect(refreshDemo({ force: true })).rejects.toBeInstanceOf(DemoConflictError);
    await prisma.member.deleteMany({ where: { userId: stranger.id } });
    expect(await snapshotOf(DEMO_WORKSPACE_ID)).toBe(before);
  });

  it('keeps the old data whole when it fails half-way', async () => {
    await refreshDemo({ create: true });
    const before = await snapshotOf(DEMO_WORKSPACE_ID);
    const ledgerBefore = await prisma.ledgerEntry.count();
    // Another building owns an ID the content step needs, so the refresh fails after the
    // structure and ledger steps already wrote.
    const { workspace, admin } = await createWorkspaceWithAdmin('blocker@test.com');
    await prisma.announcement.delete({ where: { id: 'demo-announcement-1' } });
    await prisma.announcement.create({
      data: {
        id: 'demo-announcement-1',
        workspaceId: workspace.id,
        title: 'Real',
        body: 'Real',
        createdById: admin.id,
      },
    });
    const withBlocker = await snapshotOf(DEMO_WORKSPACE_ID);

    await expect(refreshDemo({ force: true, now: daysAfter(new Date(), 40) })).rejects.toThrow();

    expect(await snapshotOf(DEMO_WORKSPACE_ID)).toBe(withBlocker);
    expect(await prisma.ledgerEntry.count()).toBe(ledgerBefore);
    expect(JSON.parse(withBlocker).ledger).toEqual(JSON.parse(before).ledger);
    expect(
      await prisma.announcement.findUniqueOrThrow({ where: { id: 'demo-announcement-1' } }),
    ).toMatchObject({ workspaceId: workspace.id, title: 'Real' });
  });
});
