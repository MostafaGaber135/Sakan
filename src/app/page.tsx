import { prisma } from '@/server/db';
import { requireUser } from '@/server/auth/session';
import { signOutAction } from '@/server/actions/auth';

export default async function HomePage() {
  const user = await requireUser();

  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <main className="mx-auto max-w-2xl p-8">
      <p className="mb-2 text-sm text-gray-500">Signed in as {user.email}</p>
      <form action={signOutAction}>
        <button type="submit" className="mb-6 text-sm underline">Sign out</button>
      </form>
      <h1 className="mb-6 text-2xl font-bold">Workspaces</h1>

      <ul className="space-y-2">
        {workspaces.map((workspace) => (
          <li key={workspace.id} className="rounded-lg border p-4">
            <p className="font-medium">{workspace.name}</p>
            {workspace.address && (
              <p className="text-sm text-gray-500">{workspace.address}</p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}