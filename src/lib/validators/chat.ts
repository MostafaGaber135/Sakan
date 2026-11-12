import { z } from 'zod';
import { GROUP_TITLE_MAX_LENGTH, MESSAGE_MAX_LENGTH } from '@/lib/chat';
import { GROUP_DESCRIPTION_MAX_LENGTH } from '@/lib/chat-messages';
import { FILE_NAME_MAX_LENGTH, MEDIA_KINDS } from '@/lib/chat-media';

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

const dimension = z.number().int().positive().max(100_000).optional();

export const mediaMessageSchema = z.object({
  pathname: z.string().min(1).max(300),
  kind: z.enum(MEDIA_KINDS),
  fileName: z.string().max(FILE_NAME_MAX_LENGTH * 2),
  caption: z.string().trim().max(MESSAGE_MAX_LENGTH).default(''),
  width: dimension,
  height: dimension,
  durationMs: z
    .number()
    .int()
    .nonnegative()
    .max(24 * 60 * 60 * 1000)
    .optional(),
  replyToId: z.string().min(1).optional(),
});

export type MediaMessageInput = z.input<typeof mediaMessageSchema>;

export const locationMessageSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().int().nonnegative().max(100_000).optional(),
  replyToId: z.string().min(1).optional(),
});

export type LocationMessageInput = z.input<typeof locationMessageSchema>;
