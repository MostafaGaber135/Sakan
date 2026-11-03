import Link from 'next/link';
import { requireUser } from '@/server/auth/session';
import { listWorkspacesForUser } from '@/server/services/workspace';
import { signOutAction } from '@/server/actions/auth';
import { CreateWorkspaceForm } from '@/components/workspaces/create-workspace-form';
import { Avatar } from '@/components/profile/avatar';
import { getAvatarUrl, getProfile } from '@/server/services/profile';

export default async function HomePage() {
  const user = await requireUser();
  const [workspaces, profile] = await Promise.all([
    listWorkspacesForUser(user.id),
    getProfile(user.id),
  ]);

  return (
    <main className="mx-auto max-w-2xl p-8">
      <div className="mb-6 flex items-center gap-3">
        <Avatar name={profile.name} src={getAvatarUrl(profile)} size={40} />
        <div>
          <p className="text-sm text-gray-500">Signed in as {profile.email}</p>
          <div className="flex gap-3 text-sm">
            <Link href="/profile" className="underline">
              Profile
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </div>

      <h1 className="mb-6 text-2xl font-bold">Workspaces</h1>

      <CreateWorkspaceForm />

      {workspaces.length === 0 ? (
        <p className="text-gray-500">You are not a member of any workspace yet.</p>
      ) : (
        <ul className="space-y-2">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <Link
                href={`/workspaces/${workspace.id}`}
                className="block rounded-lg border p-4 hover:bg-white/5"
              >
                <p className="font-medium">{workspace.name}</p>
                {workspace.address && <p className="text-sm text-gray-500">{workspace.address}</p>}
                <p className="mt-1 text-xs text-gray-400">{workspace.members[0]?.role}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
