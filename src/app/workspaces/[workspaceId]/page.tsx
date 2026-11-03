import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { formatPiasters, periodOf } from '@/lib/money';
import { listPendingInvitations } from '@/server/services/invitation';
import { listUserUnits } from '@/server/services/resident';
import { getExpenseSummary, getFundBalance } from '@/server/services/expense';
import { getUnitBalance, listUnitBalances } from '@/server/services/ledger';
import { listAnnouncements } from '@/server/services/announcement';
import { InviteMemberForm } from '@/components/invitations/invite-member-form';

type WorkspacePageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const canInvite = can(membership.role, 'members:invite');
  const canSeeFinance = can(membership.role, 'payments:record');
  const period = periodOf(new Date());

  const [invitations, myUnits, fund, monthSummary, balances, pinned] = await Promise.all([
    canInvite ? listPendingInvitations(workspaceId) : Promise.resolve([]),
    listUserUnits(workspaceId, membership.userId),
    getFundBalance(workspaceId),
    getExpenseSummary(workspaceId, period),
    canSeeFinance ? listUnitBalances(workspaceId) : Promise.resolve([]),
    listAnnouncements(workspaceId, { pinnedOnly: true }),
  ]);

  const myBalances = await Promise.all(
    myUnits.map(async (unit) => ({
      ...unit,
      balance: await getUnitBalance(workspaceId, unit.id),
    })),
  );
  const totalOwed = balances.reduce(
    (sum, unit) => (unit.balance > 0 ? sum + unit.balance : sum),
    0,
  );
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

        <div className="mt-2 flex flex-wrap gap-4">
          <Link href={`/workspaces/${workspaceId}/announcements`} className="underline">
            Announcements
          </Link>
          <Link href={`/workspaces/${workspaceId}/polls`} className="underline">
            Polls
          </Link>
          <Link href={`/workspaces/${workspaceId}/members`} className="underline">
            Members
          </Link>
          <Link href={`/workspaces/${workspaceId}/units`} className="underline">
            Units
          </Link>
          <Link href={`/workspaces/${workspaceId}/expenses`} className="underline">
            Expenses
          </Link>
          <Link href={`/workspaces/${workspaceId}/maintenance`} className="underline">
            Maintenance
          </Link>
          {canSeeFinance && (
            <Link href={`/workspaces/${workspaceId}/finance`} className="underline">
              Finance
            </Link>
          )}
          {can(membership.role, 'audit:view') && (
            <Link href={`/workspaces/${workspaceId}/audit`} className="underline">
              Activity log
            </Link>
          )}
        </div>
      </div>

      {pinned.length > 0 && (
        <section className="space-y-2">
          {pinned.map((announcement) => (
            <div key={announcement.id} className="rounded-lg border-2 p-4">
              <p className="font-semibold">📌 {announcement.title}</p>
              <p className="text-sm whitespace-pre-wrap">{announcement.body}</p>
            </div>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div className="rounded-lg border p-3">
          <p className="text-gray-500">In the fund</p>
          <p className={`font-semibold ${fund.balancePiasters < 0 ? 'text-red-600' : ''}`}>
            {formatPiasters(fund.balancePiasters)}
          </p>
        </div>
        <div className="rounded-lg border p-3">
          <p className="text-gray-500">Spent in {period}</p>
          <p className="font-semibold">{formatPiasters(monthSummary.totalPiasters)}</p>
        </div>
        {canSeeFinance && (
          <div className="rounded-lg border p-3">
            <p className="text-gray-500">Owed by units</p>
            <p className={`font-semibold ${totalOwed > 0 ? 'text-red-600' : ''}`}>
              {formatPiasters(totalOwed)}
            </p>
          </div>
        )}
      </section>

      {myBalances.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-medium">My units</h2>
          <ul className="divide-y rounded-lg border">
            {myBalances.map((unit) => (
              <li key={unit.id} className="flex justify-between gap-4 p-3 text-sm">
                <Link
                  href={`/workspaces/${workspaceId}/units/${unit.id}/statement`}
                  className="underline"
                >
                  {unit.building.name} · Unit {unit.number}
                </Link>
                <span className={unit.balance > 0 ? 'text-red-600' : 'text-green-700'}>
                  {unit.balance > 0 ? 'Owes ' : ''}
                  {formatPiasters(Math.abs(unit.balance))}
                </span>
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
