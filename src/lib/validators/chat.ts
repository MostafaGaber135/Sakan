import { z } from 'zod';
import { GROUP_TITLE_MAX_LENGTH, MESSAGE_MAX_LENGTH } from '@/lib/chat';

export const chatMessageSchema = z.object({
  body: z.string().trim().min(1, 'Write a message.').max(MESSAGE_MAX_LENGTH),
});

export const chatGroupSchema = z.object({
  title: z.string().trim().min(1, 'Give the group a name.').max(GROUP_TITLE_MAX_LENGTH),
  memberIds: z.array(z.string().min(1)).min(1, 'Add at least one other member to the group.'),
});

export type ChatGroupInput = z.infer<typeof chatGroupSchema>;
