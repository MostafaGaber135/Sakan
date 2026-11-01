'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireMember, requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { pollSchema, voteSchema } from '@/lib/validators/poll';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { castVote, closePoll, createPoll } from '@/server/services/poll';

function pollsPath(workspaceId: string) {
  return `/workspaces/${workspaceId}/polls`;
}

export async function createPollAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'polls:manage');

  const input = parseFormData(pollSchema, formData);
  if (!input.ok) {
    return input.state;
  }

  const result = await tryDomainOperation(() =>
    createPoll(workspaceId, membership.userId, input.value),
  );
  if (!result.ok) {
    return result.state;
  }
  const pollId = result.value.id;

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'poll.created',
    targetId: pollId,
    details: { question: input.value.question },
  });

  revalidatePath(pollsPath(workspaceId), 'layout');
  redirect(`${pollsPath(workspaceId)}/${pollId}`);
}

export async function voteAction(
  workspaceId: string,
  pollId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requireMember(workspaceId);

  const input = parseFormData(voteSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { unitId, optionId } = input.value;

  const result = await tryDomainOperation(() =>
    castVote(workspaceId, membership.userId, pollId, unitId, optionId),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(pollsPath(workspaceId), 'layout');
  return { success: true, message: 'Your vote is saved. You can change it until the poll closes.' };
}

export async function closePollAction(workspaceId: string, pollId: string): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'polls:manage');

  const result = await tryDomainOperation(() => closePoll(workspaceId, pollId));
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'poll.closed',
    targetId: pollId,
  });

  revalidatePath(pollsPath(workspaceId), 'layout');
  return { success: true };
}
