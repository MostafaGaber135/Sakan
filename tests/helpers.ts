import { prisma } from '@/server/db';
import { createWorkspace } from '@/server/services/workspace';

export async function resetDatabase() {
  await prisma.$executeRaw`TRUNCATE TABLE "PushSubscription", "ChatLocation", "ChatMedia", "ChatMessageHidden", "ChatMessageStar", "ChatMessageReaction", "ChatMessage", "ConversationParticipant", "Conversation", "RateLimitBucket", "Notification", "AuditLog", "PaymentReminder", "Vote", "PollOption", "Poll", "Announcement", "Attachment", "CommentReaction", "MaintenanceComment", "MaintenanceRequest", "LedgerEntry", "Expense", "FeePlan", "UnitResident", "Unit", "Building", "Invitation", "Member", "Workspace", "Session", "Account", "Verification", "User" CASCADE`;
}

export async function createUser(email: string) {
  return prisma.user.create({
    data: { name: email.split('@')[0], email },
  });
}

export async function createWorkspaceWithAdmin(adminEmail = 'admin@test.com') {
  const admin = await createUser(adminEmail);
  const workspace = await createWorkspace(admin.id, { name: 'Test Building' });
  const adminMember = await prisma.member.findFirstOrThrow({
    where: { workspaceId: workspace.id, userId: admin.id },
  });

  return { admin, workspace, adminMember };
}

export async function addMember(
  workspaceId: string,
  email: string,
  role: 'ADMIN' | 'TREASURER' | 'STAFF' | 'RESIDENT' = 'RESIDENT',
) {
  const user = await createUser(email);
  const member = await prisma.member.create({
    data: { workspaceId, userId: user.id, role },
  });

  return { user, member };
}
