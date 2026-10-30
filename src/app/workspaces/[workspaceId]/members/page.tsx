import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { listMembers } from '@/server/services/member';
import { MemberActions } from '@/components/members/member-actions';

type MembersPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function MembersPage({ params }: MembersPageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const members = await listMembers(workspaceId);
  const canManage = can(membership.role, 'members:update-role');

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Members</h1>
      </div>

      <ul className="space-y-2">
        {members.map((member) => (
          <li key={member.id} className="space-y-2 rounded-lg border p-4">
            <div>
              <p className="font-medium">
                {member.user.name}
                {member.userId === membership.userId && (
                  <span className="text-sm text-gray-500"> (you)</span>
                )}
              </p>
              {canManage && <p className="text-sm text-gray-500">{member.user.email}</p>}
              <p className="text-xs text-gray-400">{member.role}</p>
            </div>

            {canManage && (
              <MemberActions workspaceId={workspaceId} memberId={member.id} role={member.role} />
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}