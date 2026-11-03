import { z } from 'zod';

export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Give the announcement a title.').max(120),
  body: z.string().trim().min(1, 'Write the announcement.').max(5000),
});

export const newAnnouncementSchema = announcementSchema.extend({
  pinned: z.stringbool().default(false),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
export type NewAnnouncementInput = AnnouncementInput & { pinned?: boolean };
