import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { allowedNextStatuses, isFinalStatus } from '@/lib/maintenance';
import { getMaintenanceRequest } from '@/server/services/maintenance';
import { listMembers } from '@/server/services/member';
import {
  assignAction,
  changeStatusAction,
  commentAction,
  uploadRequestPhotoAction,
} from '@/server/actions/maintenance';
import { FormShell } from '@/components/form-shell';
import { PRIORITY_LABELS, STATUS_LABELS } from '@/components/maintenance/labels';

type RequestPageProps = {
  params: Promise<{ workspaceId: string; requestId: string }>;
};

export default async function RequestPage({ params }: RequestPageProps) {
  const { workspaceId, requestId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);
  const actor = { userId: membership.userId, role: membership.role };

  const request = await getMaintenanceRequest(workspaceId, actor, requestId);
  if (!request) {
    notFound();
  }

  const isManager = can(membership.role, 'maintenance:manage');
  const nextStatuses = allowedNextStatuses(request.status, {
    isManager,
    isAssignee: request.assignedToId === membership.userId,
    isRequester: request.createdById === membership.userId,
  });
  const isFinal = isFinalStatus(request.status);

  const staff =
    isManager && !isFinal
      ? (await listMembers(workspaceId)).filter(
          (member) => member.role === 'STAFF' || member.role === 'ADMIN',
        )
      : [];

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <Link
          href={`/workspaces/${workspaceId}/maintenance`}
          className="mb-6 inline-block text-sm underline"
        >
          {workspace.name} · Maintenance
        </Link>
        <h1 className="text-2xl font-bold">{request.title}</h1>
        <p className="text-sm text-gray-500">
          {STATUS_LABELS[request.status]} · {PRIORITY_LABELS[request.priority]} ·{' '}
          {request.unit
            ? `${request.unit.building.name} · Unit ${request.unit.number}`
            : 'Common area'}
        </p>
        <p className="text-sm text-gray-500">
          Reported by {request.createdBy.name}
          {request.assignedTo ? ` · Assigned to ${request.assignedTo.name}` : ' · Not assigned'}
        </p>
      </div>

      <p className="rounded-lg border p-4 text-sm whitespace-pre-wrap">{request.description}</p>

      <section className="space-y-2">
        <h2 className="font-semibold">Photos</h2>
        {request.attachments.length === 0 ? (
          <p className="text-sm text-gray-500">No photos yet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {request.attachments.map((attachment) => (
              <a
                key={attachment.id}
                href={`/workspaces/${workspaceId}/attachments/${attachment.id}`}
                target="_blank"
                rel="noreferrer"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/workspaces/${workspaceId}/attachments/${attachment.id}`}
                  alt="Maintenance photo"
                  className="aspect-square w-full rounded border object-cover"
                />
              </a>
            ))}
          </div>
        )}

        {!isFinal && (
          <FormShell
            action={uploadRequestPhotoAction.bind(null, workspaceId, request.id)}
            submitLabel="Upload photo"
          >
            <input
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="block w-full text-sm"
            />
          </FormShell>
        )}
      </section>

      {staff.length > 0 && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Assign</h2>
          <FormShell
            action={assignAction.bind(null, workspaceId, request.id)}
            submitLabel="Assign"
            resetOnSuccess={false}
          >
            <select
              name="assigneeId"
              defaultValue={request.assignedToId ?? ''}
              className="block w-full rounded border p-2 text-sm"
            >
              <option value="" disabled>
                Choose a staff member
              </option>
              {staff.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.user.name}
                </option>
              ))}
            </select>
          </FormShell>
        </section>
      )}

      {nextStatuses.length > 0 && (
        <section className="space-y-2 rounded-lg border p-4">
          <h2 className="font-semibold">Update status</h2>
          <FormShell
            action={changeStatusAction.bind(null, workspaceId, request.id)}
            submitLabel="Update"
          >
            <select name="status" className="block w-full rounded border p-2 text-sm">
              {nextStatuses.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </select>
            <input
              name="note"
              placeholder="Optional note"
              className="block w-full rounded border p-2 text-sm"
            />
          </FormShell>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Activity</h2>
        {request.comments.length === 0 ? (
          <p className="text-sm text-gray-500">No activity yet.</p>
        ) : (
          <ul className="space-y-3">
            {request.comments.map((comment) => (
              <li key={comment.id} className="text-sm">
                <p className="text-xs text-gray-500">
                  {comment.author.name} ·{' '}
                  {comment.createdAt.toLocaleString('en-GB', { timeZone: 'Africa/Cairo' })}
                  {comment.statusTo && ` · ${STATUS_LABELS[comment.statusTo]}`}
                </p>
                <p className="whitespace-pre-wrap">{comment.body}</p>
              </li>
            ))}
          </ul>
        )}

        {isFinal ? (
          <p className="text-sm text-gray-500">This request is closed.</p>
        ) : (
          <FormShell
            action={commentAction.bind(null, workspaceId, request.id)}
            submitLabel="Comment"
          >
            <textarea
              name="body"
              rows={2}
              placeholder="Write a comment"
              className="block w-full rounded border p-2 text-sm"
            />
          </FormShell>
        )}
      </section>
    </main>
  );
}
