// Validates the announcement form.
// Parse it with `parseFormData(announcementSchema, formData)` in the action.
import { z } from 'zod';

export const announcementSchema = z.object({
  title: z.string().trim().min(3, 'Give the announcement a title.').max(120),
  body: z.string().trim().min(1, 'Write the announcement.').max(5000),
});

export type AnnouncementInput = z.infer<typeof announcementSchema>;
