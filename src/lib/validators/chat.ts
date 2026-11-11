import { z } from 'zod';
import { GROUP_TITLE_MAX_LENGTH, MESSAGE_MAX_LENGTH } from '@/lib/chat';
import { GROUP_DESCRIPTION_MAX_LENGTH } from '@/lib/chat-messages';

const body = z.string().trim().min(1, 'Write a message.').max(MESSAGE_MAX_LENGTH);
const title = z.string().trim().min(1, 'Give the group a name.').max(GROUP_TITLE_MAX_LENGTH);

export const chatMessageSchema = z.object({
  body,
  replyToId: z.string().min(1).optional(),
});

export const editMessageSchema = z.object({ body });

export const chatGroupSchema = z.object({
  title,
  memberIds: z.array(z.string().min(1)).min(1, 'Add at least one other member to the group.'),
});

export const groupInfoSchema = z.object({
  title,
  description: z
    .string()
    .trim()
    .max(GROUP_DESCRIPTION_MAX_LENGTH, 'Keep the description under 500 characters.')
    .default(''),
});

export const groupMembersSchema = z.object({
  memberIds: z.array(z.string().min(1)).min(1, 'Pick at least one member to add.'),
});

export type ChatGroupInput = z.infer<typeof chatGroupSchema>;
