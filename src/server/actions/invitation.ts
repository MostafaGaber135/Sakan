'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireUser } from '@/server/auth/session';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { checkRateLimits } from '@/server/rate-limit';
import {
  acceptInvitation,
  createInvitation,
  InvitationError,
} from '@/server/services/invitation';
import { createInvitationSchema } from '@/lib/validators/invitation';
import { invitationEmail } from '@/lib/emails';
import { sendEmail } from '@/server/email';

export type InvitationFormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: boolean;
  message?: string;
};

export async function createInvitationAction(
  workspaceId: string,
  _prevState: InvitationFormState,
  formData: FormData,
): Promise<InvitationFormState> {
  const { user, workspace } = await requirePermission(workspaceId, 'members:invite');

  const parsed = createInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const limited = await checkRateLimits([
    { key: `invite:user:${user.id}`, rule: RATE_LIMITS.invite },
  ]);
  if (limited) {
    return { error: limited };
  }

  let invitation: Awaited<ReturnType<typeof createInvitation>>;
  try {
    invitation = await createInvitation(workspaceId, user.id, parsed.data);
  } catch (error) {
    if (error instanceof InvitationError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.invited',
    targetId: invitation.id,
    details: { email: invitation.email, role: invitation.role },
  });

  revalidatePath(`/workspaces/${workspaceId}`);

  try {
    await sendEmail({
      to: invitation.email,
      ...invitationEmail({
        workspaceName: workspace.name,
        inviterName: user.name,
        role: invitation.role,
        link: `${process.env.BETTER_AUTH_URL}/invitations/${invitation.token}`,
      }),
    });
  } catch (error) {
    console.error(error);
    return {
      success: true,
      message: 'Invitation created, but the email could not be sent. Copy the link below and send it yourself.',
    };
  }

  return { success: true, message: `Invitation sent to ${invitation.email}.` };
}

export async function acceptInvitationAction(token: string): Promise<InvitationFormState> {
  const user = await requireUser();

  let workspaceId: string;
  try {
    workspaceId = await acceptInvitation(token, user);
  } catch (error) {
    if (error instanceof InvitationError) {
      return { error: error.message };
    }
    throw error;
  }

  redirect(`/workspaces/${workspaceId}`);
}