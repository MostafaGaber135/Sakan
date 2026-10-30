import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';

type WorkspacePageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function WorkspacePage({ params }: WorkspacePageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);
  return (
    <main className="mx-auto max-w-2xl p-8">
      <Link href="/" className="mb-6 inline-block text-sm underline">
        All workspaces
      </Link>

      <h1 className="text-2xl font-bold">{workspace.name}</h1>
      {workspace.address && <p className="text-gray-500">{workspace.address}</p>}
      <p className="mt-2 text-sm text-gray-400">Your role: {membership.role}</p>

      {can(membership.role, 'members:invite') && (
  <p className="mt-4 text-sm text-green-500">You can invite members to this workspace.</p>
)}
    </main>
  );
}