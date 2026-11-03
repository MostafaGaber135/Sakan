import 'server-only';
import { announcementEmail } from '@/lib/emails';
import { workspacePath } from '@/lib/paths';
import { sendEmail } from '@/server/email';
import { listAnnouncementRecipients } from '@/server/services/announcement';

type Announcement = { title: string; body: string };
type Workspace = { id: string; name: string };
type Author = { id: string; name: string };

export async function emailAnnouncement(
  workspace: Workspace,
  author: Author,
  announcement: Announcement,
) {
  const link = `${process.env.BETTER_AUTH_URL ?? ''}${workspacePath(workspace.id, 'announcements')}`;
  const recipients = await listAnnouncementRecipients(workspace.id, author.id);

  for (const recipient of recipients) {
    try {
      await sendEmail({
        to: recipient.email,
        ...announcementEmail({
          name: recipient.name,
          workspaceName: workspace.name,
          authorName: author.name,
          title: announcement.title,
          body: announcement.body,
          link,
        }),
      });
    } catch (error) {
      console.error(`Announcement email to ${recipient.email} failed`, error);
    }
  }
}
