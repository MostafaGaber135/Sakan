import { createHmac, randomBytes } from 'node:crypto';
import { isRedirectError } from 'next/dist/client/components/redirect-error';
import { getURLFromRedirectError } from 'next/dist/client/components/redirect';
import { prisma } from '@/server/db';
import { auth } from '@/server/auth/auth';
import { refreshDemo } from '@/server/demo/refresh';
import {
  DEMO_BLOCKED_PARAM,
  DEMO_BLOCKED_VALUE,
  DEMO_WORKSPACE_IDS,
  demoId,
  demoLoginId,
  demoUserIds,
  type DemoLocale,
} from '@/lib/demo';

export { cookieStoreOf, freshRequest, headersOf, type FakeRequest } from './fake-request';

export async function seedDemo(now = new Date()) {
  return refreshDemo({ create: true, force: true, now });
}

/** One demo workspace's IDs, for tests that run against both. */
export function demoCopy(locale: DemoLocale) {
  return {
    locale,
    workspaceId: DEMO_WORKSPACE_IDS[locale],
    admin: demoLoginId(locale, 'admin'),
    resident: demoLoginId(locale, 'resident'),
    userIds: demoUserIds(locale),
    id: (key: string) => demoId(locale, key),
  };
}

export const AR = demoCopy('ar');
export const EN = demoCopy('en');
export const DEMO_COPIES = [AR, EN];
/** Every demo account in both workspaces. */
export const ALL_DEMO_USER_IDS = [...AR.userIds, ...EN.userIds];

/** A signed session cookie for any user, as the browser would send it. */
export async function sessionCookieFor(userId: string, minutes = 60) {
  const token = randomBytes(24).toString('hex');
  await prisma.session.create({
    data: {
      token,
      userId,
      expiresAt: new Date(Date.now() + minutes * 60_000),
      ipAddress: '',
      userAgent: '',
    },
  });
  const context = await auth.$context;
  const signature = createHmac('sha256', context.secret).update(token).digest('base64');
  return `${context.authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`;
}

/** Where a thrown redirect() was going, or null if the error was something else. */
export function redirectTarget(error: unknown) {
  return isRedirectError(error) ? getURLFromRedirectError(error) : null;
}

export function isDemoBlock(error: unknown) {
  const target = redirectTarget(error);
  return target !== null && target.includes(`${DEMO_BLOCKED_PARAM}=${DEMO_BLOCKED_VALUE}`);
}

/** How the result of calling something turned out: what it returned, or what it threw. */
export async function outcomeOf(run: () => unknown) {
  try {
    return { returned: await run(), thrown: undefined };
  } catch (error) {
    return { returned: undefined, thrown: error };
  }
}

/**
 * A fingerprint of everything a visitor could change. If it is the same after an action, nothing
 * was written.
 */
export async function databaseFingerprint() {
  const [counts] = await prisma.$queryRaw<Record<string, bigint | Date | null>[]>`
    SELECT
      (SELECT COUNT(*) FROM "LedgerEntry") AS ledger,
      (SELECT COUNT(*) FROM "Expense") AS expenses,
      (SELECT MAX("voidedAt") FROM "Expense") AS "expenseVoided",
      (SELECT COUNT(*) FROM "Unit") AS units,
      (SELECT MAX("updatedAt") FROM "Unit") AS "unitChanged",
      (SELECT COUNT(*) FROM "Building") AS buildings,
      (SELECT COUNT(*) FROM "UnitResident") AS residents,
      (SELECT MAX("endDate") FROM "UnitResident") AS "residentEnded",
      (SELECT COUNT(*) FROM "Member") AS members,
      (SELECT MAX("updatedAt") FROM "Member") AS "memberChanged",
      (SELECT COUNT(*) FROM "Workspace") AS workspaces,
      (SELECT MAX("updatedAt") FROM "Workspace") AS "workspaceChanged",
      (SELECT MAX("updatedAt") FROM "FeePlan") AS "feePlanChanged",
      (SELECT COUNT(*) FROM "Invitation") AS invitations,
      (SELECT COUNT(*) FROM "MaintenanceRequest") AS requests,
      (SELECT MAX("updatedAt") FROM "MaintenanceRequest") AS "requestChanged",
      (SELECT COUNT(*) FROM "MaintenanceComment") AS comments,
      (SELECT COUNT(*) FROM "CommentReaction") AS "commentReactions",
      (SELECT COUNT(*) FROM "Attachment") AS attachments,
      (SELECT COUNT(*) FROM "Announcement") AS announcements,
      (SELECT MAX("updatedAt") FROM "Announcement") AS "announcementChanged",
      (SELECT COUNT(*) FROM "Poll") AS polls,
      (SELECT MAX("closedAt") FROM "Poll") AS "pollClosed",
      (SELECT COUNT(*) FROM "Vote") AS votes,
      (SELECT MAX("updatedAt") FROM "Vote") AS "voteChanged",
      (SELECT COUNT(*) FROM "AuditLog") AS audit,
      (SELECT COUNT(*) FROM "Notification" WHERE "readAt" IS NULL) AS "unreadNotifications",
      (SELECT COUNT(*) FROM "Conversation") AS chats,
      (SELECT MAX("changedAt") FROM "Conversation") AS "chatChanged",
      (SELECT COUNT(*) FROM "ConversationParticipant") AS participants,
      (SELECT MAX("lastReadAt") FROM "ConversationParticipant") AS "lastRead",
      (SELECT COUNT(*) FROM "ConversationParticipant" WHERE "mutedUntil" IS NOT NULL OR "pinnedAt" IS NOT NULL OR "archivedAt" IS NOT NULL) AS "chatSettings",
      (SELECT COUNT(*) FROM "ChatMessage") AS messages,
      (SELECT MAX("editedAt") FROM "ChatMessage") AS "messageEdited",
      (SELECT MAX("deletedAt") FROM "ChatMessage") AS "messageDeleted",
      (SELECT COUNT(*) FROM "ChatMessageReaction") AS reactions,
      (SELECT COUNT(*) FROM "ChatMessageStar") AS stars,
      (SELECT COUNT(*) FROM "ChatMessageHidden") AS hidden,
      (SELECT COUNT(*) FROM "PushSubscription") AS "pushSubscriptions",
      (SELECT COUNT(*) FROM "User") AS users,
      (SELECT MAX("updatedAt") FROM "User") AS "userChanged",
      (SELECT MAX("lastSeenAt") FROM "User") AS "lastSeen",
      (SELECT COUNT(*) FROM "Session") AS sessions,
      (SELECT COUNT(*) FROM "Account") AS accounts,
      (SELECT COUNT(*) FROM "Verification") AS verifications`;
  return counts;
}
