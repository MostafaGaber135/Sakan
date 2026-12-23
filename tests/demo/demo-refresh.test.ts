import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { DEMO_PEOPLE, demoEmail } from '@/lib/demo';
import { AR, EN, DEMO_COPIES } from './fixtures';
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

const demoLedger = (workspaceId = AR.workspaceId) =>
  prisma.ledgerEntry.findMany({ where: { workspaceId }, orderBy: { id: 'asc' } });

const ARABIC_LETTERS = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Every piece of text the English workspace shows, read back from the database. */
async function englishText() {
  const workspaceId = EN.workspaceId;
  const inWorkspace = { where: { workspaceId } };
  const requests = await prisma.maintenanceRequest.findMany({
    ...inWorkspace,
    include: { comments: true },
  });
  const polls = await prisma.poll.findMany({ ...inWorkspace, include: { options: true } });
  const chats = await prisma.conversation.findMany({ ...inWorkspace, include: { messages: true } });
  return {
    workspace: await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } }),
    users: await prisma.user.findMany({ where: { id: { in: EN.userIds } } }),
    buildings: await prisma.building.findMany(inWorkspace),
    units: await prisma.unit.findMany(inWorkspace),
    ledger: await prisma.ledgerEntry.findMany(inWorkspace),
    expenses: await prisma.expense.findMany(inWorkspace),
    requests,
    announcements: await prisma.announcement.findMany(inWorkspace),
    polls,
    chats,
    notifications: await prisma.notification.findMany(inWorkspace),
    activity: await prisma.auditLog.findMany(inWorkspace),
  };
}

/** A row's ID without its workspace's prefix, so the two copies can be compared. */
const withoutPrefix = (value: string) => value.replace(/demo-(en-)?/g, '');

beforeEach(async () => {
  await resetDatabase();
});

// Each refresh writes both workspaces, which takes a while on the remote test database.
describe('refreshDemo', { timeout: 180_000 }, () => {
  it('refuses to create the building on a visit: only the seed script does', async () => {
    expect(await refreshDemo()).toBe('missing');
    expect(await prisma.workspace.count()).toBe(0);
  });

  it.each(DEMO_COPIES)(
    'builds a recent-looking building in each language ($locale), scoped to the demo only',
    async (copy) => {
      const now = new Date();

      expect(await refreshDemo({ create: true, now })).toBe('refreshed');

      const where = { workspaceId: copy.workspaceId };
      const counts = {
        units: await prisma.unit.count({ where }),
        ledger: await prisma.ledgerEntry.count({ where }),
        expenses: await prisma.expense.count({ where }),
        requests: await prisma.maintenanceRequest.count({ where }),
        polls: await prisma.poll.count({ where }),
        announcements: await prisma.announcement.count({ where }),
        chats: await prisma.conversation.count({ where }),
      };
      expect(counts).toMatchObject({
        units: 18,
        requests: 6,
        polls: 3,
        announcements: 4,
        chats: 4,
      });
      expect(counts.ledger).toBeGreaterThan(100);
      expect(counts.expenses).toBeGreaterThan(10);

      // Fresh-looking: the newest of everything is from the last few days, nothing in the future.
      const newestMessage = await prisma.chatMessage.findFirstOrThrow({
        where: { conversation: where },
        orderBy: { createdAt: 'desc' },
      });
      const newestAnnouncement = await prisma.announcement.findFirstOrThrow({
        where,
        orderBy: { createdAt: 'desc' },
      });
      for (const date of [newestMessage.createdAt, newestAnnouncement.createdAt]) {
        expect(date.getTime()).toBeLessThanOrEqual(now.getTime());
        expect(now.getTime() - date.getTime()).toBeLessThan(3 * DAY_MS);
      }
      const period = now.toISOString().slice(0, 7);
      expect(await prisma.ledgerEntry.count({ where: { ...where, type: 'CHARGE', period } })).toBe(
        18,
      );

      const users = await prisma.user.findMany({
        where: { id: { in: copy.userIds } },
        select: { email: true, locale: true },
      });
      expect(users).toHaveLength(16);
      const domain = copy.locale === 'ar' ? '@demo.example.com' : '@en.demo.example.com';
      expect(users.every(({ email }) => email.endsWith(domain))).toBe(true);
      expect(users.every(({ locale }) => locale === copy.locale)).toBe(true);
    },
  );

  it('keeps the Arabic IDs the first demo was seeded with', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });
    const period = now.toISOString().slice(0, 7);

    expect(await prisma.workspace.findUnique({ where: { id: 'demo-workspace' } })).not.toBeNull();
    expect(await prisma.user.findUnique({ where: { id: 'demo-user-admin' } })).toMatchObject({
      email: 'admin@demo.example.com',
    });
    expect(
      await prisma.ledgerEntry.findUnique({
        where: { id: `demo-charge-demo-unit-1-101-${period}` },
      }),
    ).not.toBeNull();
    expect(
      await prisma.ledgerEntry.findUnique({
        where: { id: `demo-payment-demo-unit-1-101-${period}` },
      }),
    ).toMatchObject({ description: 'سداد الرسوم الشهرية' });
    expect(
      await prisma.expense.findUnique({ where: { id: `demo-expense-salary-${period}` } }),
    ).not.toBeNull();
    expect(
      await prisma.unitResident.findUnique({ where: { id: 'demo-residency-demo-unit-1-101' } }),
    ).not.toBeNull();
  });

  it('gives both workspaces the same structure, amounts and dates', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });

    const shape = async (workspaceId: string) => ({
      ledger: (await demoLedger(workspaceId)).map((entry) => ({
        id: withoutPrefix(entry.id),
        unitId: withoutPrefix(entry.unitId),
        type: entry.type,
        amountPiasters: entry.amountPiasters,
        period: entry.period,
        createdAt: entry.createdAt.toISOString(),
      })),
      expenses: (
        await prisma.expense.findMany({ where: { workspaceId }, orderBy: { id: 'asc' } })
      ).map((expense) => [
        withoutPrefix(expense.id),
        expense.category,
        expense.amountPiasters,
        expense.spentOn.toISOString(),
      ]),
      units: (await prisma.unit.findMany({ where: { workspaceId }, orderBy: { id: 'asc' } })).map(
        (unit) => [withoutPrefix(unit.id), unit.number, unit.floor, unit.areaSqm, unit.occupants],
      ),
      requests: (
        await prisma.maintenanceRequest.findMany({ where: { workspaceId }, orderBy: { id: 'asc' } })
      ).map((request) => [
        withoutPrefix(request.id),
        request.status,
        request.priority,
        request.createdAt.toISOString(),
      ]),
      messages: (
        await prisma.chatMessage.findMany({
          where: { conversation: { workspaceId } },
          orderBy: { id: 'asc' },
        })
      ).map((message) => [withoutPrefix(message.id), message.createdAt.toISOString()]),
    });

    const [arabic, english] = [await shape(AR.workspaceId), await shape(EN.workspaceId)];
    expect(english).toEqual(arabic);
    expect(english.ledger.length).toBeGreaterThan(100);
  });

  it('writes the English workspace with no Arabic letters anywhere', async () => {
    await refreshDemo({ create: true, now: new Date() });

    const text = JSON.stringify(await englishText());

    expect(text).toContain('Palm Compound');
    expect(text.match(ARABIC_LETTERS)?.[0] ?? null).toBeNull();
  });

  it('adds the English workspace to a database that already has the Arabic one', async () => {
    const now = new Date();
    expect(await refreshDemo({ create: true, now, locales: ['ar'] })).toBe('refreshed');
    expect(await prisma.workspace.findUnique({ where: { id: EN.workspaceId } })).toBeNull();
    const arabicBefore = await snapshotOf(AR.workspaceId);
    const ledgerBefore = await demoLedger();

    // The Arabic copy is still fresh, so only the English one is written.
    expect(await refreshDemo({ create: true, now: daysAfter(now, 0.1) })).toBe('refreshed');
    expect(await snapshotOf(AR.workspaceId)).toBe(arabicBefore);
    expect(await prisma.unit.count({ where: { workspaceId: EN.workspaceId } })).toBe(18);

    // Running the seed again rewrites both, and the Arabic ledger stays byte for byte.
    expect(await refreshDemo({ create: true, force: true, now: daysAfter(now, 0.2) })).toBe(
      'refreshed',
    );
    expect(await demoLedger()).toEqual(ledgerBefore);
  });

  it('moves join dates of members that already exist back before their first payment', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });
    // Members written before join dates existed all joined on the day of the seed.
    const demoWorkspaces = { workspaceId: { in: DEMO_COPIES.map((copy) => copy.workspaceId) } };
    await prisma.member.updateMany({ where: demoWorkspaces, data: { createdAt: now } });
    const { workspace: real } = await realBuilding();
    const realBefore = await snapshotOf(real.id);

    // The next visit after the demo goes stale, as on the live site; no seed, no force.
    expect(await refreshDemo({ now: daysAfter(now, 1) })).toBe('refreshed');

    const joinedIn = async (copy: (typeof DEMO_COPIES)[number]) =>
      Promise.all(
        DEMO_PEOPLE.map(async (person) => {
          const member = await prisma.member.findUniqueOrThrow({
            where: {
              workspaceId_userId: { workspaceId: copy.workspaceId, userId: copy.id(person.key) },
            },
          });
          const firstPayment = await prisma.ledgerEntry.findFirst({
            where: {
              type: 'PAYMENT',
              unit: { residents: { some: { userId: copy.id(person.key) } } },
            },
            orderBy: { createdAt: 'asc' },
            select: { createdAt: true },
          });
          return { joined: member.createdAt, firstPayment: firstPayment?.createdAt ?? null };
        }),
      );
    const arabic = await joinedIn(AR);
    const english = await joinedIn(EN);

    expect(english.map((row) => row.joined)).toEqual(arabic.map((row) => row.joined));
    const days = new Set(arabic.map((row) => row.joined.toISOString().slice(0, 10)));
    expect(days.size).toBe(DEMO_PEOPLE.length);
    for (const { joined, firstPayment } of arabic) {
      expect(joined.getTime()).toBeGreaterThanOrEqual(Date.UTC(2024, 0, 1));
      expect(joined.getTime()).toBeLessThan(Date.UTC(2026, 6, 1));
      if (firstPayment) {
        expect(joined.getTime()).toBeLessThan(firstPayment.getTime());
      }
    }
    expect(arabic.filter((row) => row.firstPayment).length).toBeGreaterThan(10);
    expect(await snapshotOf(real.id)).toBe(realBefore);
  });

  it('keeps each workspace’s people to themselves', async () => {
    await refreshDemo({ create: true });

    for (const copy of DEMO_COPIES) {
      const workspaces = await prisma.member.findMany({
        where: { userId: { in: copy.userIds } },
        distinct: ['workspaceId'],
        select: { workspaceId: true },
      });
      expect(workspaces).toEqual([{ workspaceId: copy.workspaceId }]);
    }
    const crossChats = await prisma.conversationParticipant.count({
      where: {
        OR: [
          { userId: { in: EN.userIds }, conversation: { workspaceId: AR.workspaceId } },
          { userId: { in: AR.userIds }, conversation: { workspaceId: EN.workspaceId } },
        ],
      },
    });
    expect(crossChats).toBe(0);
  });

  it('writes nothing when an English demo account joined the Arabic building', async () => {
    await refreshDemo({ create: true });
    const before = await snapshotOf(AR.workspaceId);
    await prisma.member.create({
      data: { workspaceId: AR.workspaceId, userId: EN.admin, role: 'ADMIN' },
    });

    await expect(refreshDemo({ force: true })).rejects.toBeInstanceOf(DemoConflictError);
    await prisma.member.deleteMany({ where: { workspaceId: AR.workspaceId, userId: EN.admin } });
    expect(await snapshotOf(AR.workspaceId)).toBe(before);
  });

  it('is safe to run twice, and skips a visit while still fresh', async () => {
    const now = new Date();
    await refreshDemo({ create: true, now });
    const first = await snapshotOf(AR.workspaceId);

    expect(await refreshDemo({ now: daysAfter(now, 0.5) })).toBe('fresh');
    expect(await snapshotOf(AR.workspaceId)).toBe(first);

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
      where: { workspaceId: AR.workspaceId },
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
    expect(await prisma.workspace.count()).toBe(3);
    expect(await prisma.session.count({ where: { token: 'real-expired' } })).toBe(1);
  });

  it('clears expired demo visits and keeps current ones', async () => {
    await refreshDemo({ create: true });
    await prisma.session.createMany({
      data: [
        { token: 'old', userId: AR.admin, expiresAt: new Date(Date.now() - 60_000) },
        { token: 'current', userId: AR.resident, expiresAt: new Date(Date.now() + 60_000) },
        { token: 'old-en', userId: EN.resident, expiresAt: new Date(Date.now() - 60_000) },
        { token: 'current-en', userId: EN.admin, expiresAt: new Date(Date.now() + 60_000) },
      ],
    });

    await refreshDemo({ force: true });

    const left = await prisma.session.findMany({
      select: { token: true },
      orderBy: { token: 'asc' },
    });
    expect(left.map(({ token }) => token)).toEqual(['current', 'current-en']);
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

  it.each(['ar', 'en'] as const)(
    'writes nothing when a real account already uses a demo email (%s)',
    async (locale) => {
      await createUser(demoEmail(locale, 'resident'));

      await expect(refreshDemo({ create: true })).rejects.toBeInstanceOf(DemoConflictError);
      expect(await prisma.workspace.count()).toBe(0);
      expect(await prisma.user.count()).toBe(1);
    },
  );

  it('writes nothing when a real account sits on a demo ID', async () => {
    await prisma.user.create({
      data: { id: EN.admin, name: 'Real', email: 'real@test.com' },
    });

    await expect(refreshDemo({ create: true })).rejects.toBeInstanceOf(DemoConflictError);
    expect(await prisma.workspace.count()).toBe(0);
  });

  it('writes nothing when a real account joined the demo building', async () => {
    await refreshDemo({ create: true });
    const before = await snapshotOf(AR.workspaceId);
    const stranger = await createUser('stranger@test.com');
    await prisma.member.create({
      data: { workspaceId: AR.workspaceId, userId: stranger.id, role: 'RESIDENT' },
    });

    await expect(refreshDemo({ force: true })).rejects.toBeInstanceOf(DemoConflictError);
    await prisma.member.deleteMany({ where: { userId: stranger.id } });
    expect(await snapshotOf(AR.workspaceId)).toBe(before);
  });

  it('keeps the old data whole when it fails half-way', async () => {
    await refreshDemo({ create: true });
    const before = await snapshotOf(AR.workspaceId);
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
    const withBlocker = await snapshotOf(AR.workspaceId);

    await expect(refreshDemo({ force: true, now: daysAfter(new Date(), 40) })).rejects.toThrow();

    expect(await snapshotOf(AR.workspaceId)).toBe(withBlocker);
    expect(await prisma.ledgerEntry.count()).toBe(ledgerBefore);
    expect(JSON.parse(withBlocker).ledger).toEqual(JSON.parse(before).ledger);
    expect(
      await prisma.announcement.findUniqueOrThrow({ where: { id: 'demo-announcement-1' } }),
    ).toMatchObject({ workspaceId: workspace.id, title: 'Real' });
  });
});
