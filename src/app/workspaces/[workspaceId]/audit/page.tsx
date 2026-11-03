import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { getAuditLabel } from '@/lib/audit';
import { formatPiasters } from '@/lib/money';
import { listAuditLog } from '@/server/services/audit';

type AuditPageProps = {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ before?: string }>;
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Cairo',
});

function formatDetails(details: unknown) {
  if (!details || typeof details !== 'object' || Array.isArray(details)) {
    return [];
  }
  return Object.entries(details as Record<string, unknown>).map(([key, value]) => {
    if (key.endsWith('Piasters') && typeof value === 'number') {
      return `${key.replace(/Piasters$/, '')}: ${formatPiasters(value)}`;
    }
    return `${key}: ${String(value)}`;
  });
}

export default async function AuditPage({ params, searchParams }: AuditPageProps) {
  const { workspaceId } = await params;
  const { before } = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);

  if (!can(membership.role, 'audit:view')) {
    notFound();
  }

  const { entries, nextBefore } = await listAuditLog(workspaceId, { before });

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="text-sm underline">
          Back to {workspace.name}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Activity log</h1>
        <p className="text-sm text-gray-500">Who did what in this workspace, newest first.</p>
      </div>

      {entries.length === 0 ? (
        <p className="text-gray-500">Nothing recorded yet.</p>
      ) : (
        <ul className="divide-y rounded border">
          {entries.map((entry) => (
            <li key={entry.id} className="space-y-1 p-3">
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-medium">{getAuditLabel(entry.action)}</p>
                <p className="shrink-0 text-xs text-gray-500">
                  {dateFormat.format(entry.createdAt)}
                </p>
              </div>
              <p className="text-sm text-gray-600">
                {entry.actor ? entry.actor.name : 'Sakan (automatic)'}
              </p>
              {formatDetails(entry.details).length > 0 && (
                <p className="text-xs text-gray-500">{formatDetails(entry.details).join(' · ')}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {nextBefore && (
        <Link
          href={`/workspaces/${workspaceId}/audit?before=${nextBefore}`}
          className="inline-block text-sm underline"
        >
          Older entries
        </Link>
      )}
    </main>
  );
}
