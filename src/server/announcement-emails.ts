import 'server-only';
import { announcementEmail } from '@/lib/emails';
import { workspacePath } from '@/lib/paths';
import { absoluteUrl } from '@/lib/app-url';
import { sendEmails } from '@/server/email';
import { storedEmailLanguage } from '@/server/email-language';
import { listAnnouncementRecipients } from '@/server/services/announcement';
import { isDemoWorkspace } from '@/lib/demo';

type Announcement = { title: string; body: string };
type Workspace = { id: string; name: string };
type Author = { id: string; name: string };

export async function emailAnnouncement(
  workspace: Workspace,
  author: Author,
  announcement: Announcement,
) {
  if (isDemoWorkspace(workspace.id)) {
    return { sent: 0, failed: 0 };
  }
  const link = absoluteUrl(workspacePath(workspace.id, 'announcements'));
  const recipients = await listAnnouncementRecipients(workspace.id, author.id);

  return sendEmails(
    recipients.map((recipient) => ({
      to: recipient.email,
      ...announcementEmail(
        {
          name: recipient.name,
          workspaceName: workspace.name,
          authorName: author.name,
          title: announcement.title,
          body: announcement.body,
          link,
        },
        storedEmailLanguage(recipient.locale),
      ),
    })),
  );
}
