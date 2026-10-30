import { prisma } from '@/server/db';

export default async function HomePage() {
  const workspaces = await prisma.workspace.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <main className="mx-auto max-w-2xl p-8">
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