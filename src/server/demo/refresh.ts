import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { BUILDING_CHAT_KEY, directChatKey } from '@/lib/chat';
import { calculateMonthlyFee, periodOf, periodRange, shiftPeriod } from '@/lib/money';
import {
  DEMO_ADMIN_ID,
  DEMO_PEOPLE,
  DEMO_RESIDENT_ID,
  DEMO_WORKSPACE_ID,
  demoEmail,
} from '@/lib/demo';
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_BUILDINGS,
  DEMO_CHATS,
  DEMO_EXPENSES,
  DEMO_LAST_SEEN_MINUTES,
  DEMO_POLLS,
  DEMO_REQUESTS,
  DEMO_UNITS,
  DEMO_WORKSPACE,
  FEE_PER_SQM_PIASTERS,
  STAFF_ID,
  TREASURER_ID,
} from './data';

type Tx = Prisma.TransactionClient;

/**
 * Keeps the demo building looking current.
 *
 * Ledger entries are only ever inserted, never updated or deleted, so this keeps working once the
 * database refuses changes to them. Each run adds the charges, payments and expenses that are
 * missing up to today, under fixed IDs, so running it again adds nothing twice. Everything else
 * (maintenance, polls, announcements, chat, notifications, activity) is deleted and rebuilt with
 * dates counted back from now. Every delete names the demo workspace, or a demo account's ID.
 */

export const DEMO_HISTORY_MONTHS = 6;
/** A visit refreshes the demo when it is older than this. */
export const DEMO_STALE_AFTER_HOURS = 20;
const LOCK_KEY = 'sakan:demo-refresh';
const TRANSACTION_TIMEOUT_MS = 60_000;

export class DemoConflictError extends Error {}

export type RefreshResult = 'refreshed' | 'fresh' | 'busy' | 'missing';

type RefreshOptions = {
  now?: Date;
  /** The seed script creates the building; a visit only refreshes one that exists. */
  create?: boolean;
  /** Refresh even if it ran recently. */
  force?: boolean;
};

const DEMO_USER_IDS = DEMO_PEOPLE.map((person) => person.id);
const HOUR_MS = 60 * 60 * 1000;

export async function refreshDemo({
  now = new Date(),
  create = false,
  force = false,
}: RefreshOptions = {}): Promise<RefreshResult> {
  return prisma.$transaction(
    async (tx) => {
      // Two visitors at once: the second goes in with the data as it is.
      const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtext(${LOCK_KEY})) AS locked`;
      if (!locked) {
        return 'busy';
      }

      const workspace = await tx.workspace.findUnique({
        where: { id: DEMO_WORKSPACE_ID },
        select: { updatedAt: true },
      });
      if (!workspace && !create) {
        return 'missing';
      }
      if (
        workspace &&
        !force &&
        now.getTime() - workspace.updatedAt.getTime() < DEMO_STALE_AFTER_HOURS * HOUR_MS
      ) {
        return 'fresh';
      }

      await assertNoConflicts(tx);
      await writeStructure(tx);
      await appendLedger(tx, now);
      await rebuildContent(tx, now);
      await cleanUpAccounts(tx, now);
      // Marks when this ran: the next visit compares against it.
      await tx.workspace.update({
        where: { id: DEMO_WORKSPACE_ID },
        data: { updatedAt: now },
      });
      return 'refreshed';
    },
    { timeout: TRANSACTION_TIMEOUT_MS, maxWait: TRANSACTION_TIMEOUT_MS },
  );
}

/** Stops before writing anything if a real account sits on a demo ID or email. */
async function assertNoConflicts(tx: Tx) {
  const emails = DEMO_PEOPLE.map((person) => demoEmail(person.handle));
  const users = await tx.user.findMany({
    where: { OR: [{ id: { in: DEMO_USER_IDS } }, { email: { in: emails } }] },
    select: { id: true, email: true },
  });
  for (const user of users) {
    const person = DEMO_PEOPLE.find((candidate) => candidate.id === user.id);
    if (!person || user.email !== demoEmail(person.handle)) {
      throw new DemoConflictError(
        'A real account already uses a demo ID or email, so the demo was not written.',
      );
    }
  }

  const elsewhere = await tx.member.count({
    where: { userId: { in: DEMO_USER_IDS }, workspaceId: { not: DEMO_WORKSPACE_ID } },
  });
  if (elsewhere > 0) {
    throw new DemoConflictError('A demo account belongs to another building, so nothing changed.');
  }

  const strangers = await tx.member.count({
    where: { workspaceId: DEMO_WORKSPACE_ID, userId: { notIn: DEMO_USER_IDS } },
  });
  if (strangers > 0) {
    throw new DemoConflictError('A real account belongs to the demo building, so nothing changed.');
  }
}

async function writeStructure(tx: Tx) {
  await tx.workspace.upsert({
    where: { id: DEMO_WORKSPACE_ID },
    create: { id: DEMO_WORKSPACE_ID, ...DEMO_WORKSPACE },
    update: DEMO_WORKSPACE,
  });

  for (const person of DEMO_PEOPLE) {
    const user = {
      name: person.name,
      email: demoEmail(person.handle),
      emailVerified: true,
      image: null,
      avatarPathname: null,
      locale: 'ar',
    };
    await tx.user.upsert({
      where: { id: person.id },
      create: { id: person.id, ...user },
      update: user,
    });
    await tx.member.upsert({
      where: { workspaceId_userId: { workspaceId: DEMO_WORKSPACE_ID, userId: person.id } },
      create: { workspaceId: DEMO_WORKSPACE_ID, userId: person.id, role: person.role },
      update: { role: person.role },
    });
  }

  for (const building of DEMO_BUILDINGS) {
    await tx.building.upsert({
      where: { id: building.id },
      create: { ...building, workspaceId: DEMO_WORKSPACE_ID },
      update: { name: building.name },
    });
  }

  for (const seed of DEMO_UNITS) {
    const fields = { number: seed.number, floor: seed.floor, areaSqm: seed.areaSqm };
    await tx.unit.upsert({
      where: { id: seed.id },
      create: {
        id: seed.id,
        workspaceId: DEMO_WORKSPACE_ID,
        buildingId: seed.buildingId,
        occupants: seed.occupants,
        ...fields,
      },
      update: { occupants: seed.occupants, ...fields },
    });
  }

  // Residents are not ledger rows, so they can be put back exactly.
  await tx.unitResident.deleteMany({ where: { unit: { workspaceId: DEMO_WORKSPACE_ID } } });
  await tx.unitResident.createMany({
    data: DEMO_UNITS.flatMap((seed) =>
      seed.resident
        ? [
            {
              id: `demo-residency-${seed.id}`,
              unitId: seed.id,
              userId: seed.resident.userId,
              type: seed.resident.type,
              isRepresentative: true,
              startDate: new Date(Date.UTC(2024, 0, 1)),
            },
          ]
        : [],
    ),
  });

  await tx.feePlan.upsert({
    where: { workspaceId: DEMO_WORKSPACE_ID },
    create: {
      workspaceId: DEMO_WORKSPACE_ID,
      method: 'BY_AREA',
      amountPiasters: FEE_PER_SQM_PIASTERS,
    },
    update: { method: 'BY_AREA', amountPiasters: FEE_PER_SQM_PIASTERS },
  });
}

function monthIndex(period: string) {
  const [year, month] = period.split('-').map(Number);
  return year * 12 + month;
}

function dayOf(period: string, day: number, hour: number) {
  const { start } = periodRange(period);
  return new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), day, hour));
}

/** The same every run, so an amount never changes once written. */
function wobble(key: string, spread: number) {
  let hash = 0;
  for (const char of key) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  return (Math.abs(hash) % (2 * spread + 1)) - spread;
}

async function historyStart(tx: Tx, now: Date) {
  const earliest = await tx.ledgerEntry.findFirst({
    where: { workspaceId: DEMO_WORKSPACE_ID, type: 'CHARGE', period: { not: null } },
    orderBy: { period: 'asc' },
    select: { period: true },
  });
  const window = shiftPeriod(periodOf(now), -(DEMO_HISTORY_MONTHS - 1));
  return earliest?.period && earliest.period < window ? earliest.period : window;
}

function periodsBetween(first: string, last: string) {
  const periods: string[] = [];
  for (let period = first; period <= last; period = shiftPeriod(period, 1)) {
    periods.push(period);
  }
  return periods;
}

/** Inserts only. createMany with skipDuplicates becomes INSERT … ON CONFLICT DO NOTHING. */
async function appendLedger(tx: Tx, now: Date) {
  const first = await historyStart(tx, now);
  const periods = periodsBetween(first, periodOf(now));
  const plan = { method: 'BY_AREA' as const, amountPiasters: FEE_PER_SQM_PIASTERS };
  const fee = (areaSqm: number) => calculateMonthlyFee(plan, { areaSqm });

  const charges: Prisma.LedgerEntryCreateManyInput[] = [];
  const payments: Prisma.LedgerEntryCreateManyInput[] = [];
  for (const period of periods) {
    const chargedAt = dayOf(period, 1, 3);
    for (const seed of DEMO_UNITS) {
      if (chargedAt <= now) {
        charges.push({
          id: `demo-charge-${seed.id}-${period}`,
          workspaceId: DEMO_WORKSPACE_ID,
          unitId: seed.id,
          type: 'CHARGE',
          amountPiasters: fee(seed.areaSqm),
          period,
          description: `Monthly fee ${period}`,
          createdById: null,
          createdAt: chargedAt,
        });
      }

      const paidAt = dayOf(period, seed.pays.day, 10);
      if (paidAt > now) {
        continue;
      }
      let months = 1;
      if (seed.pays.kind === 'every-third-month') {
        if (monthIndex(period) % 3 !== seed.pays.offset) {
          continue;
        }
        // Pays for this month and the two before it, but never for months before the history.
        months = [0, -1, -2].filter((back) => shiftPeriod(period, back) >= first).length;
      }
      payments.push({
        id: `demo-payment-${seed.id}-${period}`,
        workspaceId: DEMO_WORKSPACE_ID,
        unitId: seed.id,
        type: 'PAYMENT',
        amountPiasters: -fee(seed.areaSqm) * months,
        description: months > 1 ? `سداد ${months} أشهر` : 'سداد الرسوم الشهرية',
        createdById: TREASURER_ID,
        createdAt: paidAt,
      });
    }
  }
  await tx.ledgerEntry.createMany({ data: [...charges, ...payments], skipDuplicates: true });

  const expenses: Prisma.ExpenseCreateManyInput[] = [];
  for (const period of periods) {
    for (const seed of DEMO_EXPENSES) {
      const spentAt = dayOf(period, seed.day, 10);
      if (spentAt > now || (seed.everyOtherMonth && monthIndex(period) % 2 === 1)) {
        continue;
      }
      const pounds = seed.pounds + wobble(`${seed.key}-${period}`, Math.round(seed.pounds * 0.1));
      expenses.push({
        id: `demo-expense-${seed.key}-${period}`,
        workspaceId: DEMO_WORKSPACE_ID,
        category: seed.category,
        amountPiasters: pounds * 100,
        description: seed.description,
        spentOn: dayOf(period, seed.day, 0),
        splitMethod: null,
        createdById: TREASURER_ID,
        createdAt: spentAt,
      });
    }
  }
  await tx.expense.createMany({ data: expenses, skipDuplicates: true });
}

async function rebuildContent(tx: Tx, now: Date) {
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR_MS);
  const where = { workspaceId: DEMO_WORKSPACE_ID };

  // Children go with their parents (comments, votes, messages, reactions); none are ledger rows.
  await tx.notification.deleteMany({ where });
  await tx.attachment.deleteMany({ where });
  await tx.maintenanceRequest.deleteMany({ where });
  await tx.poll.deleteMany({ where });
  await tx.announcement.deleteMany({ where });
  await tx.auditLog.deleteMany({ where });
  await tx.conversation.deleteMany({ where });
  await tx.invitation.deleteMany({ where });
  await tx.paymentReminder.deleteMany({ where: { unit: where } });

  for (const request of DEMO_REQUESTS) {
    await tx.maintenanceRequest.create({
      data: {
        id: request.id,
        workspaceId: DEMO_WORKSPACE_ID,
        unitId: request.unitId,
        title: request.title,
        description: request.description,
        status: request.status,
        priority: request.priority,
        createdById: request.createdById,
        assignedToId: request.assignedToId,
        resolvedAt: request.resolvedHoursAgo ? at(request.resolvedHoursAgo) : null,
        createdAt: at(request.hoursAgo),
        updatedAt: at(request.comments.at(-1)?.hoursAgo ?? request.hoursAgo),
        comments: {
          create: request.comments.map((comment, index) => ({
            id: `${request.id}-comment-${index + 1}`,
            authorId: comment.authorId,
            body: comment.body,
            statusTo: comment.statusTo ?? null,
            createdAt: at(comment.hoursAgo),
          })),
        },
      },
    });
  }

  await tx.notification.createMany({
    data: [
      {
        userId: DEMO_ADMIN_ID,
        workspaceId: DEMO_WORKSPACE_ID,
        type: 'MAINTENANCE_REPORTED',
        requestId: 'demo-request-2',
        actorId: 'demo-user-07',
        title: 'New maintenance request',
        createdAt: at(3),
      },
      {
        userId: DEMO_ADMIN_ID,
        workspaceId: DEMO_WORKSPACE_ID,
        type: 'MAINTENANCE_REPORTED',
        requestId: 'demo-request-3',
        actorId: 'demo-user-05',
        title: 'New maintenance request',
        readAt: at(24),
        createdAt: at(26),
      },
      {
        userId: DEMO_RESIDENT_ID,
        workspaceId: DEMO_WORKSPACE_ID,
        type: 'MAINTENANCE_STATUS',
        requestId: 'demo-request-1',
        actorId: STAFF_ID,
        statusTo: 'IN_PROGRESS',
        title: 'Request status changed',
        createdAt: at(30),
      },
      {
        userId: DEMO_RESIDENT_ID,
        workspaceId: DEMO_WORKSPACE_ID,
        type: 'MAINTENANCE_COMMENT',
        requestId: 'demo-request-1',
        actorId: STAFF_ID,
        title: 'New comment',
        createdAt: at(30),
      },
    ],
  });

  for (const announcement of DEMO_ANNOUNCEMENTS) {
    const { hoursAgo, ...fields } = announcement;
    await tx.announcement.create({
      data: {
        ...fields,
        workspaceId: DEMO_WORKSPACE_ID,
        createdAt: at(hoursAgo),
        updatedAt: at(hoursAgo),
      },
    });
  }

  const residentOf = new Map(
    DEMO_UNITS.flatMap((seed) => (seed.resident ? [[seed.id, seed.resident.userId]] : [])),
  );
  for (const poll of DEMO_POLLS) {
    const closesAt = at(-poll.closesInHours);
    await tx.poll.create({
      data: {
        id: poll.id,
        workspaceId: DEMO_WORKSPACE_ID,
        question: poll.question,
        description: poll.description,
        closesAt,
        closedAt: poll.closesInHours < 0 ? closesAt : null,
        createdById: poll.createdById,
        createdAt: at(poll.hoursAgo),
        options: {
          create: poll.options.map((label, position) => ({
            id: `${poll.id}-option-${position}`,
            label,
            position,
          })),
        },
      },
    });
    await tx.vote.createMany({
      data: poll.votes.map(([unitSuffix, option], index) => {
        const unitId = `demo-unit-${unitSuffix}`;
        const votedAt = at(poll.hoursAgo - 1 - index);
        return {
          pollId: poll.id,
          optionId: `${poll.id}-option-${option}`,
          unitId,
          voterId: residentOf.get(unitId) ?? DEMO_ADMIN_ID,
          createdAt: votedAt,
          updatedAt: votedAt,
        };
      }),
    });
  }

  for (const chat of DEMO_CHATS) {
    const last = chat.messages.at(-1)!;
    const people = chat.people ?? [];
    const uniqueKey =
      chat.kind === 'BUILDING'
        ? BUILDING_CHAT_KEY
        : chat.kind === 'DIRECT'
          ? directChatKey(people[0].userId, people[1].userId)
          : null;
    const firstAt = at(chat.messages[0].hoursAgo + 1);
    await tx.conversation.create({
      data: {
        id: chat.id,
        workspaceId: DEMO_WORKSPACE_ID,
        kind: chat.kind,
        title: chat.title ?? null,
        description: chat.description ?? null,
        uniqueKey,
        createdById: chat.kind === 'BUILDING' ? null : people[0].userId,
        createdAt: firstAt,
        lastMessageAt: at(last.hoursAgo),
        changedAt: at(last.hoursAgo),
      },
    });
    await tx.chatMessage.createMany({
      data: chat.messages.map((message, index) => ({
        id: `${chat.id}-message-${index + 1}`,
        conversationId: chat.id,
        authorId: message.authorId,
        body: message.body,
        createdAt: at(message.hoursAgo),
      })),
    });

    // Everyone has read everything except the demo accounts, who see a few unread messages.
    const lastReadFor = (userId: string) => {
      const isDemoLogin = userId === DEMO_ADMIN_ID || userId === DEMO_RESIDENT_ID;
      const readUpTo = chat.messages.length - 1 - (isDemoLogin ? chat.unreadForDemo : 0);
      return readUpTo >= 0 ? at(chat.messages[readUpTo].hoursAgo) : firstAt;
    };
    const participants =
      chat.kind === 'BUILDING' ? DEMO_PEOPLE.map((person) => ({ userId: person.id })) : people;
    await tx.conversationParticipant.createMany({
      data: participants.map((person) => ({
        conversationId: chat.id,
        userId: person.userId,
        role: 'role' in person && person.role === 'ADMIN' ? 'ADMIN' : 'MEMBER',
        joinedAt: firstAt,
        lastReadAt: lastReadFor(person.userId),
      })),
    });
  }
  await tx.chatMessageReaction.createMany({
    data: [
      { messageId: 'demo-chat-building-message-2', userId: 'demo-user-01', emoji: '👍' },
      { messageId: 'demo-chat-building-message-2', userId: 'demo-user-08', emoji: '👍' },
      { messageId: 'demo-chat-building-message-7', userId: DEMO_ADMIN_ID, emoji: '🙏' },
    ],
  });

  for (const [userId, minutes] of Object.entries(DEMO_LAST_SEEN_MINUTES)) {
    await tx.user.update({
      where: { id: userId },
      data: { lastSeenAt: new Date(now.getTime() - minutes * 60_000) },
    });
  }

  await tx.auditLog.createMany({
    data: [
      {
        actorId: TREASURER_ID,
        action: 'payment.recorded',
        targetId: 'demo-unit-1-101',
        details: { unitId: 'demo-unit-1-101', amountPiasters: 56_000 },
        createdAt: at(6),
      },
      {
        actorId: TREASURER_ID,
        action: 'expense.recorded',
        targetId: null,
        details: {
          description: 'كهرباء السلالم والمصاعد',
          category: 'ELECTRICITY',
          amountPiasters: 270_000,
          splitMethod: null,
        },
        createdAt: at(30),
      },
      {
        actorId: STAFF_ID,
        action: 'maintenance.status_changed',
        targetId: 'demo-request-1',
        details: { status: 'IN_PROGRESS' },
        createdAt: at(30),
      },
      {
        actorId: DEMO_ADMIN_ID,
        action: 'announcement.posted',
        targetId: 'demo-announcement-2',
        details: { title: 'قطع المياه يوم الخميس' },
        createdAt: at(22),
      },
      {
        actorId: DEMO_ADMIN_ID,
        action: 'poll.created',
        targetId: 'demo-poll-2',
        details: { question: 'هل نوافق على تركيب بوابة إلكترونية للجراج؟' },
        createdAt: at(18),
      },
      {
        actorId: 'demo-user-07',
        action: 'maintenance.created',
        targetId: 'demo-request-2',
        details: { priority: 'URGENT' },
        createdAt: at(3),
      },
    ].map((entry) => ({ ...entry, workspaceId: DEMO_WORKSPACE_ID })),
  });
}

/** Demo accounts never have a password, Google or notifications, and old visits are cleared. */
async function cleanUpAccounts(tx: Tx, now: Date) {
  const demoUsers = { userId: { in: DEMO_USER_IDS } };
  await tx.session.deleteMany({ where: { ...demoUsers, expiresAt: { lt: now } } });
  await tx.account.deleteMany({ where: demoUsers });
  await tx.pushSubscription.deleteMany({ where: demoUsers });
}
