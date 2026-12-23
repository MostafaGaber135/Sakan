import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { BUILDING_CHAT_KEY, directChatKey } from '@/lib/chat';
import { calculateMonthlyFee, periodOf, periodRange, shiftPeriod } from '@/lib/money';
import {
  ADMIN_KEY,
  DEMO_LOCALES,
  DEMO_PEOPLE,
  DEMO_WORKSPACE_IDS,
  RESIDENT_KEY,
  TREASURER_KEY,
  demoEmail,
  demoId,
  demoUserIds,
  type DemoLocale,
} from '@/lib/demo';
import {
  DEMO_ACTIVITY,
  DEMO_ANNOUNCEMENTS,
  DEMO_BUILDINGS,
  DEMO_CHATS,
  DEMO_EXPENSES,
  DEMO_LAST_SEEN_MINUTES,
  DEMO_NOTIFICATIONS,
  DEMO_POLLS,
  DEMO_REACTIONS,
  DEMO_REQUESTS,
  DEMO_UNITS,
  DEMO_WORKSPACE,
  FEE_PER_SQM_PIASTERS,
  PAYMENT_DESCRIPTION,
  type Text,
} from './data';

type Tx = Prisma.TransactionClient;

/**
 * Keeps the two demo workspaces, Arabic and English, looking current.
 *
 * Ledger entries are only ever inserted, never updated or deleted, so this keeps working once the
 * database refuses changes to them. Each run adds the charges, payments and expenses that are
 * missing up to today, under fixed IDs, so running it again adds nothing twice. Everything else
 * (maintenance, polls, announcements, chat, notifications, activity) is deleted and rebuilt with
 * dates counted back from now. Every delete names one demo workspace, or one of its accounts' IDs.
 */

export const DEMO_HISTORY_MONTHS = 6;
/** A visit refreshes the demo when it is older than this. */
export const DEMO_STALE_AFTER_HOURS = 20;
const LOCK_KEY = 'sakan:demo-refresh';
const TRANSACTION_TIMEOUT_MS = 120_000;

export class DemoConflictError extends Error {}

export type RefreshResult = 'refreshed' | 'fresh' | 'busy' | 'missing';

type RefreshOptions = {
  now?: Date;
  /** The seed script creates the workspaces; a visit only refreshes ones that exist. */
  create?: boolean;
  /** Refresh even if it ran recently. */
  force?: boolean;
  /** Which copies; both unless a visit names the one it is going into. */
  locales?: readonly DemoLocale[];
};

const HOUR_MS = 60 * 60 * 1000;

/** One copy of the demo: its IDs and its language. */
type Copy = {
  locale: DemoLocale;
  workspaceId: string;
  userIds: string[];
  id: (key: string) => string;
  text: (value: Text) => string;
};

function copyOf(locale: DemoLocale): Copy {
  return {
    locale,
    workspaceId: DEMO_WORKSPACE_IDS[locale],
    userIds: demoUserIds(locale),
    id: (key) => demoId(locale, key),
    text: (value) => value[locale],
  };
}

/**
 * Refreshes each copy that is stale, in one transaction behind one lock. 'refreshed' when any copy
 * was rewritten, 'fresh' when none needed it, 'missing' when none exists and create is off.
 */
export async function refreshDemo({
  now = new Date(),
  create = false,
  force = false,
  locales = DEMO_LOCALES,
}: RefreshOptions = {}): Promise<RefreshResult> {
  return prisma.$transaction(
    async (tx) => {
      // Two visitors at once: the second goes in with the data as it is.
      const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
        SELECT pg_try_advisory_xact_lock(hashtext(${LOCK_KEY})) AS locked`;
      if (!locked) {
        return 'busy';
      }

      const copies = locales.map(copyOf);
      // Nothing is written if any copy has a real account on a demo ID or email.
      for (const copy of copies) {
        await assertNoConflicts(tx, copy);
      }

      const results: RefreshResult[] = [];
      for (const copy of copies) {
        results.push(await refreshCopy(tx, copy, { now, create, force }));
      }
      if (results.includes('refreshed')) {
        return 'refreshed';
      }
      return results.includes('fresh') ? 'fresh' : 'missing';
    },
    { timeout: TRANSACTION_TIMEOUT_MS, maxWait: TRANSACTION_TIMEOUT_MS },
  );
}

async function refreshCopy(
  tx: Tx,
  copy: Copy,
  { now, create, force }: { now: Date; create: boolean; force: boolean },
): Promise<RefreshResult> {
  const workspace = await tx.workspace.findUnique({
    where: { id: copy.workspaceId },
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

  await writeStructure(tx, copy);
  await appendLedger(tx, copy, now);
  await rebuildContent(tx, copy, now);
  await cleanUpAccounts(tx, copy, now);
  // Marks when this ran: the next visit compares against it.
  await tx.workspace.update({ where: { id: copy.workspaceId }, data: { updatedAt: now } });
  return 'refreshed';
}

/** Stops before writing anything if a real account sits on a demo ID or email. */
async function assertNoConflicts(tx: Tx, copy: Copy) {
  const emails = DEMO_PEOPLE.map((person) => demoEmail(copy.locale, person.handle));
  const users = await tx.user.findMany({
    where: { OR: [{ id: { in: copy.userIds } }, { email: { in: emails } }] },
    select: { id: true, email: true },
  });
  for (const user of users) {
    const person = DEMO_PEOPLE.find((candidate) => copy.id(candidate.key) === user.id);
    if (!person || user.email !== demoEmail(copy.locale, person.handle)) {
      throw new DemoConflictError(
        'A real account already uses a demo ID or email, so the demo was not written.',
      );
    }
  }

  // This also keeps the two copies apart: an English account in the Arabic building stops it.
  const elsewhere = await tx.member.count({
    where: { userId: { in: copy.userIds }, workspaceId: { not: copy.workspaceId } },
  });
  if (elsewhere > 0) {
    throw new DemoConflictError('A demo account belongs to another building, so nothing changed.');
  }

  const strangers = await tx.member.count({
    where: { workspaceId: copy.workspaceId, userId: { notIn: copy.userIds } },
  });
  if (strangers > 0) {
    throw new DemoConflictError('A real account belongs to the demo building, so nothing changed.');
  }
}

async function writeStructure(tx: Tx, copy: Copy) {
  const workspace = {
    name: copy.text(DEMO_WORKSPACE.name),
    address: copy.text(DEMO_WORKSPACE.address),
    latitude: DEMO_WORKSPACE.latitude,
    longitude: DEMO_WORKSPACE.longitude,
  };
  await tx.workspace.upsert({
    where: { id: copy.workspaceId },
    create: { id: copy.workspaceId, ...workspace },
    update: workspace,
  });

  for (const person of DEMO_PEOPLE) {
    const id = copy.id(person.key);
    const user = {
      name: copy.text(person.name),
      email: demoEmail(copy.locale, person.handle),
      emailVerified: true,
      image: null,
      avatarPathname: null,
      locale: copy.locale,
    };
    await tx.user.upsert({ where: { id }, create: { id, ...user }, update: user });
    await tx.member.upsert({
      where: { workspaceId_userId: { workspaceId: copy.workspaceId, userId: id } },
      create: {
        workspaceId: copy.workspaceId,
        userId: id,
        role: person.role,
        createdAt: person.joinedAt,
      },
      // Set on every run too, so members written before join dates existed pick them up.
      update: { role: person.role, createdAt: person.joinedAt },
    });
  }

  for (const building of DEMO_BUILDINGS) {
    const name = copy.text(building.name);
    await tx.building.upsert({
      where: { id: copy.id(building.key) },
      create: { id: copy.id(building.key), name, workspaceId: copy.workspaceId },
      update: { name },
    });
  }

  for (const seed of DEMO_UNITS) {
    const fields = { number: seed.number, floor: seed.floor, areaSqm: seed.areaSqm };
    await tx.unit.upsert({
      where: { id: copy.id(seed.key) },
      create: {
        id: copy.id(seed.key),
        workspaceId: copy.workspaceId,
        buildingId: copy.id(seed.buildingKey),
        occupants: seed.occupants,
        ...fields,
      },
      update: { occupants: seed.occupants, ...fields },
    });
  }

  // Residents are not ledger rows, so they can be put back exactly.
  await tx.unitResident.deleteMany({ where: { unit: { workspaceId: copy.workspaceId } } });
  await tx.unitResident.createMany({
    data: DEMO_UNITS.flatMap((seed) =>
      seed.resident
        ? [
            {
              id: copy.id(`residency-${copy.id(seed.key)}`),
              unitId: copy.id(seed.key),
              userId: copy.id(seed.resident.userKey),
              type: seed.resident.type,
              isRepresentative: true,
              startDate: new Date(Date.UTC(2024, 0, 1)),
            },
          ]
        : [],
    ),
  });

  await tx.feePlan.upsert({
    where: { workspaceId: copy.workspaceId },
    create: {
      workspaceId: copy.workspaceId,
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

async function historyStart(tx: Tx, copy: Copy, now: Date) {
  const earliest = await tx.ledgerEntry.findFirst({
    where: { workspaceId: copy.workspaceId, type: 'CHARGE', period: { not: null } },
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
async function appendLedger(tx: Tx, copy: Copy, now: Date) {
  const first = await historyStart(tx, copy, now);
  const periods = periodsBetween(first, periodOf(now));
  const plan = { method: 'BY_AREA' as const, amountPiasters: FEE_PER_SQM_PIASTERS };
  const fee = (areaSqm: number) => calculateMonthlyFee(plan, { areaSqm });
  const treasurerId = copy.id(TREASURER_KEY);

  const charges: Prisma.LedgerEntryCreateManyInput[] = [];
  const payments: Prisma.LedgerEntryCreateManyInput[] = [];
  for (const period of periods) {
    const chargedAt = dayOf(period, 1, 3);
    for (const seed of DEMO_UNITS) {
      const unitId = copy.id(seed.key);
      if (chargedAt <= now) {
        charges.push({
          id: copy.id(`charge-${unitId}-${period}`),
          workspaceId: copy.workspaceId,
          unitId,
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
        id: copy.id(`payment-${unitId}-${period}`),
        workspaceId: copy.workspaceId,
        unitId,
        type: 'PAYMENT',
        amountPiasters: -fee(seed.areaSqm) * months,
        description: copy.text(
          months > 1 ? PAYMENT_DESCRIPTION.months(months) : PAYMENT_DESCRIPTION.single,
        ),
        createdById: treasurerId,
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
        id: copy.id(`expense-${seed.key}-${period}`),
        workspaceId: copy.workspaceId,
        category: seed.category,
        amountPiasters: pounds * 100,
        description: copy.text(seed.description),
        spentOn: dayOf(period, seed.day, 0),
        splitMethod: null,
        createdById: treasurerId,
        createdAt: spentAt,
      });
    }
  }
  await tx.expense.createMany({ data: expenses, skipDuplicates: true });
}

/** Swaps keys for this copy's IDs, and two-language text for this copy's language. */
function localiseDetails(copy: Copy, details: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(details).map(([field, value]) => {
      if (field === 'unitKey' && typeof value === 'string') {
        return ['unitId', copy.id(value)];
      }
      if (value && typeof value === 'object' && 'ar' in value && 'en' in value) {
        return [field, copy.text(value as Text)];
      }
      return [field, value];
    }),
  ) as Prisma.InputJsonObject;
}

async function rebuildContent(tx: Tx, copy: Copy, now: Date) {
  const at = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR_MS);
  const where = { workspaceId: copy.workspaceId };
  const { id, text } = copy;
  const adminId = id(ADMIN_KEY);
  const residentId = id(RESIDENT_KEY);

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
    const requestId = id(request.key);
    await tx.maintenanceRequest.create({
      data: {
        id: requestId,
        workspaceId: copy.workspaceId,
        unitId: request.unitKey ? id(request.unitKey) : null,
        title: text(request.title),
        description: text(request.description),
        status: request.status,
        priority: request.priority,
        createdById: id(request.createdBy),
        assignedToId: request.assignedTo ? id(request.assignedTo) : null,
        resolvedAt: request.resolvedHoursAgo ? at(request.resolvedHoursAgo) : null,
        createdAt: at(request.hoursAgo),
        updatedAt: at(request.comments.at(-1)?.hoursAgo ?? request.hoursAgo),
        comments: {
          create: request.comments.map((comment, index) => ({
            id: `${requestId}-comment-${index + 1}`,
            authorId: id(comment.author),
            body: text(comment.body),
            statusTo: comment.statusTo ?? null,
            createdAt: at(comment.hoursAgo),
          })),
        },
      },
    });
  }

  // The list shows each notification from its type, in the reader's language; the title is a
  // fallback that never shows.
  const NOTIFICATION_TITLES = {
    MAINTENANCE_REPORTED: 'New maintenance request',
    MAINTENANCE_STATUS: 'Request status changed',
    MAINTENANCE_COMMENT: 'New comment',
  } as const;
  await tx.notification.createMany({
    data: DEMO_NOTIFICATIONS.map((notification) => ({
      userId: id(notification.userKey),
      workspaceId: copy.workspaceId,
      type: notification.type,
      requestId: id(notification.requestKey),
      actorId: id(notification.actorKey),
      statusTo: notification.statusTo ?? null,
      title: NOTIFICATION_TITLES[notification.type],
      readAt: notification.readHoursAgo === undefined ? null : at(notification.readHoursAgo),
      createdAt: at(notification.hoursAgo),
    })),
  });

  for (const announcement of DEMO_ANNOUNCEMENTS) {
    await tx.announcement.create({
      data: {
        id: id(announcement.key),
        workspaceId: copy.workspaceId,
        title: text(announcement.title),
        body: text(announcement.body),
        pinned: announcement.pinned,
        createdById: id(announcement.createdBy),
        createdAt: at(announcement.hoursAgo),
        updatedAt: at(announcement.hoursAgo),
      },
    });
  }

  const residentOf = new Map(
    DEMO_UNITS.flatMap((seed) =>
      seed.resident ? [[id(seed.key), id(seed.resident.userKey)]] : [],
    ),
  );
  for (const poll of DEMO_POLLS) {
    const pollId = id(poll.key);
    const closesAt = at(-poll.closesInHours);
    await tx.poll.create({
      data: {
        id: pollId,
        workspaceId: copy.workspaceId,
        question: text(poll.question),
        description: text(poll.description),
        closesAt,
        closedAt: poll.closesInHours < 0 ? closesAt : null,
        createdById: id(poll.createdBy),
        createdAt: at(poll.hoursAgo),
        options: {
          create: poll.options.map((label, position) => ({
            id: `${pollId}-option-${position}`,
            label: text(label),
            position,
          })),
        },
      },
    });
    await tx.vote.createMany({
      data: poll.votes.map(([unitSuffix, option], index) => {
        const unitId = id(`unit-${unitSuffix}`);
        const votedAt = at(poll.hoursAgo - 1 - index);
        return {
          pollId,
          optionId: `${pollId}-option-${option}`,
          unitId,
          voterId: residentOf.get(unitId) ?? adminId,
          createdAt: votedAt,
          updatedAt: votedAt,
        };
      }),
    });
  }

  for (const chat of DEMO_CHATS) {
    const chatId = id(chat.key);
    const last = chat.messages.at(-1)!;
    const people = (chat.people ?? []).map((person) => ({
      userId: id(person.userKey),
      role: person.role,
    }));
    const uniqueKey =
      chat.kind === 'BUILDING'
        ? BUILDING_CHAT_KEY
        : chat.kind === 'DIRECT'
          ? directChatKey(people[0].userId, people[1].userId)
          : null;
    const firstAt = at(chat.messages[0].hoursAgo + 1);
    await tx.conversation.create({
      data: {
        id: chatId,
        workspaceId: copy.workspaceId,
        kind: chat.kind,
        title: chat.title ? text(chat.title) : null,
        description: chat.description ? text(chat.description) : null,
        uniqueKey,
        createdById: chat.kind === 'BUILDING' ? null : people[0].userId,
        createdAt: firstAt,
        lastMessageAt: at(last.hoursAgo),
        changedAt: at(last.hoursAgo),
      },
    });
    await tx.chatMessage.createMany({
      data: chat.messages.map((message, index) => ({
        id: `${chatId}-message-${index + 1}`,
        conversationId: chatId,
        authorId: id(message.author),
        body: text(message.body),
        createdAt: at(message.hoursAgo),
      })),
    });

    // Everyone has read everything except the demo accounts, who see a few unread messages.
    const lastReadFor = (userId: string) => {
      const isDemoLogin = userId === adminId || userId === residentId;
      const readUpTo = chat.messages.length - 1 - (isDemoLogin ? chat.unreadForDemo : 0);
      return readUpTo >= 0 ? at(chat.messages[readUpTo].hoursAgo) : firstAt;
    };
    const participants =
      chat.kind === 'BUILDING'
        ? copy.userIds.map((userId) => ({ userId, role: undefined }))
        : people;
    await tx.conversationParticipant.createMany({
      data: participants.map((person) => ({
        conversationId: chatId,
        userId: person.userId,
        role: person.role === 'ADMIN' ? 'ADMIN' : 'MEMBER',
        joinedAt: firstAt,
        lastReadAt: lastReadFor(person.userId),
      })),
    });
  }
  await tx.chatMessageReaction.createMany({
    data: DEMO_REACTIONS.map((reaction) => ({
      messageId: id(reaction.messageKey),
      userId: id(reaction.userKey),
      emoji: reaction.emoji,
    })),
  });

  for (const [userKey, minutes] of Object.entries(DEMO_LAST_SEEN_MINUTES)) {
    await tx.user.update({
      where: { id: id(userKey) },
      data: { lastSeenAt: new Date(now.getTime() - minutes * 60_000) },
    });
  }

  await tx.auditLog.createMany({
    data: DEMO_ACTIVITY.map((entry) => ({
      workspaceId: copy.workspaceId,
      actorId: id(entry.actorKey),
      action: entry.action,
      targetId: entry.targetKey ? id(entry.targetKey) : null,
      details: localiseDetails(copy, entry.details),
      createdAt: at(entry.hoursAgo),
    })),
  });
}

/** Demo accounts never have a password, Google or notifications, and old visits are cleared. */
async function cleanUpAccounts(tx: Tx, copy: Copy, now: Date) {
  const demoUsers = { userId: { in: copy.userIds } };
  await tx.session.deleteMany({ where: { ...demoUsers, expiresAt: { lt: now } } });
  await tx.account.deleteMany({ where: demoUsers });
  await tx.pushSubscription.deleteMany({ where: demoUsers });
}
