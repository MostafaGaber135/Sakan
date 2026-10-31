import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { listPendingInvitations } from '@/server/services/invitation';
import { listMyUnits } from '@/server/services/resident';
import { InviteMemberForm } from '@/components/invitations/invite-member-form';

type WorkspacePageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const canInvite = can(membership.role, 'members:invite');
  const canSeeFinance = can(membership.role, 'payments:record');

  const [invitations, myUnits] = await Promise.all([
    canInvite ? listPendingInvitations(workspaceId) : Promise.resolve([]),
    listMyUnits(workspaceId, membership.userId),
  ]);
  const appUrl = process.env.BETTER_AUTH_URL;

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <Link href="/" className="mb-6 inline-block text-sm underline">
          All workspaces
        </Link>
        <h1 className="text-2xl font-bold">{workspace.name}</h1>
        {workspace.address && <p className="text-gray-500">{workspace.address}</p>}
        <p className="mt-2 text-sm text-gray-400">Your role: {membership.role}</p>

        <div className="mt-2 flex gap-4">
          <Link href={`/workspaces/${workspaceId}/members`} className="underline">
            Members
          </Link>
          <Link href={`/workspaces/${workspaceId}/units`} className="underline">
            Units
          </Link>
          {canSeeFinance && (
            <Link href={`/workspaces/${workspaceId}/finance`} className="underline">
              Finance
            </Link>
          )}
          <Link href={`/workspaces/${workspaceId}/expenses`} className="underline">
            Expenses
          </Link>
        </div>
      </div>

      {myUnits.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">My units</h2>
          <ul className="space-y-1">
            {myUnits.map((unit) => (
              <li key={unit.id}>
                <Link
                  href={`/workspaces/${workspaceId}/units/${unit.id}/statement`}
                  className="text-sm underline"
                >
                  {unit.building.name} · Unit {unit.number}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canInvite && (
        <>
          <InviteMemberForm workspaceId={workspaceId} />

          <section>
            <h2 className="mb-2 font-medium">Pending invitations</h2>
            {invitations.length === 0 ? (
              <p className="text-sm text-gray-500">No pending invitations.</p>
            ) : (
              <ul className="space-y-2">
                {invitations.map((invitation) => (
                  <li key={invitation.id} className="rounded-lg border p-3 text-sm">
                    <p>
                      {invitation.email} · {invitation.role}
                    </p>
                    <p className="break-all text-gray-500">
                      {appUrl}/invitations/{invitation.token}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}