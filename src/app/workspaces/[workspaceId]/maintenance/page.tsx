import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { listMaintenanceRequests } from '@/server/services/maintenance';
import { listUnits } from '@/server/services/unit';
import { listUserUnits } from '@/server/services/resident';
import { createRequestAction } from '@/server/actions/maintenance';
import { FormShell } from '@/components/form-shell';
import { PRIORITY_LABELS, STATUS_LABELS } from '@/components/maintenance/labels';

type MaintenancePageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function MaintenancePage({ params }: MaintenancePageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);
  const actor = { userId: membership.userId, role: membership.role };
  const seesAllUnits = can(membership.role, 'maintenance:view-all');

  const [requests, units] = await Promise.all([
    listMaintenanceRequests(workspaceId, actor),
    seesAllUnits ? listUnits(workspaceId) : listUserUnits(workspaceId, membership.userId),
  ]);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Maintenance</h1>
      </div>

      <section className="space-y-2 rounded-lg border p-4">
        <h2 className="font-semibold">Report a problem</h2>
        <FormShell action={createRequestAction.bind(null, workspaceId)} submitLabel="Report">
          <label className="block text-sm">
            Where
            <select name="unitId" className="mt-1 block w-full rounded border p-2">
              <option value="">Common area (elevator, stairs, entrance...)</option>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.building.name} · Unit {unit.number}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Title
            <input
              name="title"
              placeholder="Water leak in the kitchen"
              className="mt-1 block w-full rounded border p-2"
            />
          </label>
          <label className="block text-sm">
            Details
            <textarea
              name="description"
              rows={3}
              className="mt-1 block w-full rounded border p-2"
            />
          </label>
          <label className="block text-sm">
            Priority
            <select
              name="priority"
              defaultValue="NORMAL"
              className="mt-1 block w-full rounded border p-2"
            >
              {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </FormShell>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Requests</h2>
        {requests.length === 0 ? (
          <p className="text-sm text-gray-500">No requests yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {requests.map((request) => (
              <li key={request.id} className="p-3 text-sm">
                <Link
                  href={`/workspaces/${workspaceId}/maintenance/${request.id}`}
                  className="font-medium underline"
                >
                  {request.title}
                </Link>
                <p className="text-xs text-gray-500">
                  {STATUS_LABELS[request.status]} · {PRIORITY_LABELS[request.priority]} ·{' '}
                  {request.unit
                    ? `${request.unit.building.name} · Unit ${request.unit.number}`
                    : 'Common area'}
                  {request.assignedTo && ` · ${request.assignedTo.name}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
