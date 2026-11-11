'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth/session';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { rateLimitCheck } from '@/lib/rate-limits';
import { HOME_PATH, invitationPath, workspacePath } from '@/lib/paths';
import { absoluteUrl } from '@/lib/app-url';
import { checkRateLimits } from '@/server/rate-limit';
import {
  acceptInvitation,
  createInvitation,
  declineInvitation,
  deleteInvitation,
  renewInvitation,
} from '@/server/services/invitation';
import { createInvitationSchema } from '@/lib/validators/invitation';
import { invitationEmail } from '@/lib/emails';
import { sendEmail } from '@/server/email';
import { currentEmailLanguage } from '@/server/email-language';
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

  const limited = await checkRateLimits([rateLimitCheck('invite', user.id)]);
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

  revalidatePath(workspacePath(workspaceId, 'members'));

  const emailed = await sendInvitationEmail(invitation, workspace.name, user.name);
  if (!emailed) {
    return {
      success: true,
      message:
        'Invitation created, but the email could not be sent. Copy the link from Pending invitations and send it yourself.',
    };
  }

  return { success: true, message: `Invitation sent to ${invitation.email}.` };
}

export async function renewInvitationAction(
  workspaceId: string,
  invitationId: string,
): Promise<FormState> {
  const { user, workspace } = await requirePermission(workspaceId, 'members:invite');

  const limited = await checkRateLimits([rateLimitCheck('invite', user.id)]);
  if (limited) {
    return { error: limited };
  }

  const result = await tryDomainOperation(() => renewInvitation(workspaceId, invitationId));
  if (!result.ok) {
    return result.state;
  }
  const invitation = result.value;

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'invitation.renewed',
    targetId: invitation.id,
    details: { email: invitation.email },
  });
  revalidatePath(workspacePath(workspaceId, 'members'));

  const emailed = await sendInvitationEmail(invitation, workspace.name, user.name);
  return emailed
    ? { success: true, message: `Invitation sent again to ${invitation.email}.` }
    : { error: 'The new link is ready, but the email could not be sent. Copy the link instead.' };
}

export async function deleteInvitationAction(
  workspaceId: string,
  invitationId: string,
): Promise<FormState> {
  const { user } = await requirePermission(workspaceId, 'members:invite');

  const result = await tryDomainOperation(() => deleteInvitation(workspaceId, invitationId));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: user.id,
    action: 'invitation.deleted',
    targetId: invitationId,
  });
  revalidatePath(workspacePath(workspaceId, 'members'));
  return { success: true, message: 'Invitation revoked.' };
}

async function sendInvitationEmail(
  invitation: { email: string; role: string; token: string },
  workspaceName: string,
  inviterName: string,
) {
  try {
    await sendEmail({
      to: invitation.email,
      ...invitationEmail(
        {
          workspaceName,
          inviterName,
          role: invitation.role,
          link: absoluteUrl(invitationPath(invitation.token)),
        },
        await currentEmailLanguage(),
      ),
    });
    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

export async function acceptInvitationAction(token: string): Promise<FormState> {
  const user = await requireUser();

  const result = await tryDomainOperation(() => acceptInvitation(token, user));
  if (!result.ok) {
    return result.state;
  }

  redirect(workspacePath(result.value));
}

export async function declineInvitationAction(token: string): Promise<FormState> {
  const user = await requireUser();

  const result = await tryDomainOperation(() => declineInvitation(token, user));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId: result.value.workspaceId,
    actorId: user.id,
    action: 'invitation.declined',
    targetId: result.value.id,
  });
  revalidatePath(HOME_PATH);
  return { success: true, message: 'Invitation declined.' };
}
