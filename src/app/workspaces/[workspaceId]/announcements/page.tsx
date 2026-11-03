import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { listAnnouncements, MAX_PINNED } from '@/server/services/announcement';
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  setPinnedAction,
  updateAnnouncementAction,
} from '@/server/actions/announcement';
import { FormShell } from '@/components/form-shell';
import { ActionButton } from '@/components/units/action-button';

type AnnouncementsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function AnnouncementsPage({ params }: AnnouncementsPageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'announcements:manage');

  const announcements = await listAnnouncements(workspaceId);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Announcements</h1>
      </div>

      {canManage && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Post an announcement</h2>
          <FormShell action={createAnnouncementAction.bind(null, workspaceId)} submitLabel="Post">
            <input
              name="title"
              placeholder="Water cut tomorrow"
              className="block w-full rounded border p-2 text-sm"
            />
            <textarea
              name="body"
              rows={4}
              placeholder="The water will be cut from 10 AM to 2 PM for maintenance."
              className="block w-full rounded border p-2 text-sm"
            />
          </FormShell>
          <p className="text-xs text-gray-500">You can pin up to {MAX_PINNED} announcements.</p>
        </section>
      )}

      {announcements.length === 0 ? (
        <p className="text-sm text-gray-500">No announcements yet.</p>
      ) : (
        <ul className="space-y-3">
          {announcements.map((announcement) => (
            <li
              key={announcement.id}
              className={`space-y-2 rounded-lg border p-4 ${announcement.pinned ? 'border-2' : ''}`}
            >
              <div>
                <p className="font-semibold">
                  {announcement.pinned && <span className="mr-2 text-xs">📌 Pinned</span>}
                  {announcement.title}
                </p>
                <p className="text-xs text-gray-500">
                  {announcement.createdBy.name} ·{' '}
                  {announcement.createdAt.toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo' })}
                </p>
              </div>
              <p className="text-sm whitespace-pre-wrap">{announcement.body}</p>

              {canManage && (
                <div className="space-y-2 border-t pt-2">
                  <div className="flex gap-4 text-sm">
                    <ActionButton
                      action={setPinnedAction.bind(
                        null,
                        workspaceId,
                        announcement.id,
                        !announcement.pinned,
                      )}
                      label={announcement.pinned ? 'Unpin' : 'Pin'}
                      pendingLabel="Saving..."
                    />
                    <ActionButton
                      action={deleteAnnouncementAction.bind(null, workspaceId, announcement.id)}
                      label="Delete"
                      pendingLabel="Deleting..."
                      className="text-red-600"
                    />
                  </div>

                  <details>
                    <summary className="cursor-pointer text-sm underline">Edit</summary>
                    <div className="mt-2">
                      <FormShell
                        action={updateAnnouncementAction.bind(null, workspaceId, announcement.id)}
                        submitLabel="Save"
                        resetOnSuccess={false}
                      >
                        <input
                          name="title"
                          defaultValue={announcement.title}
                          className="block w-full rounded border p-2 text-sm"
                        />
                        <textarea
                          name="body"
                          rows={4}
                          defaultValue={announcement.body}
                          className="block w-full rounded border p-2 text-sm"
                        />
                      </FormShell>
                    </div>
                  </details>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
