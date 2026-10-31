'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { requireMember, requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { pollSchema, voteSchema } from '@/lib/validators/poll';
import type { FormState } from '@/lib/form-state';
import { castVote, closePoll, createPoll, PollError } from '@/server/services/poll';

function pollsPath(workspaceId: string) {
  return `/workspaces/${workspaceId}/polls`;
}

export async function createPollAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'polls:manage');

  const parsed = pollSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  let pollId: string;
  try {
    const poll = await createPoll(workspaceId, membership.userId, parsed.data);
    pollId = poll.id;
  } catch (error) {
    if (error instanceof PollError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'poll.created',
    targetId: pollId,
    details: { question: parsed.data.question },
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

  const parsed = voteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await castVote(
      workspaceId,
      membership.userId,
      pollId,
      parsed.data.unitId,
      parsed.data.optionId,
    );
  } catch (error) {
    if (error instanceof PollError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath(pollsPath(workspaceId), 'layout');
  return { success: true, message: 'Your vote is saved. You can change it until the poll closes.' };
}

export async function closePollAction(workspaceId: string, pollId: string): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'polls:manage');

  try {
    await closePoll(workspaceId, pollId);
  } catch (error) {
    if (error instanceof PollError) {
      return { error: error.message };
    }
    throw error;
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