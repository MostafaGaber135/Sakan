'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/session';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { RATE_LIMITS } from '@/lib/rate-limits';
import { invitationPath, workspacePath } from '@/lib/paths';
import { checkRateLimits } from '@/server/rate-limit';
import { acceptInvitation, createInvitation } from '@/server/services/invitation';
import { createInvitationSchema } from '@/lib/validators/invitation';
import { invitationEmail } from '@/lib/emails';
import { sendEmail } from '@/server/email';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';

export async function createInvitationAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { user, workspace } = await requirePermission(workspaceId, 'members:invite');

  const input = parseFormData(createInvitationSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const limited = await checkRateLimits([
    { key: `invite:user:${user.id}`, rule: RATE_LIMITS.invite },
  ]);
  if (limited) {
    return { error: limited };
  }

  const result = await tryDomainOperation(() =>
    createInvitation(workspaceId, user.id, input.value),
  );
  if (!result.ok) {
    return result.state;
  }
  const invitation = result.value;

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'member.invited',
    targetId: invitation.id,
    details: { email: invitation.email, role: invitation.role },
  });

  revalidatePath(workspacePath(workspaceId));

  try {
    await sendEmail({
      to: invitation.email,
      ...invitationEmail({
        workspaceName: workspace.name,
        inviterName: user.name,
        role: invitation.role,
        link: `${process.env.BETTER_AUTH_URL}${invitationPath(invitation.token)}`,
      }),
    });
  } catch (error) {
    console.error(error);
    return {
      success: true,
      message:
        'Invitation created, but the email could not be sent. Copy the link below and send it yourself.',
    };
  }

  return { success: true, message: `Invitation sent to ${invitation.email}.` };
}

export async function acceptInvitationAction(token: string): Promise<FormState> {
  const user = await requireUser();

  const result = await tryDomainOperation(() => acceptInvitation(token, user));
  if (!result.ok) {
    return result.state;
  }

  redirect(workspacePath(result.value));
}
