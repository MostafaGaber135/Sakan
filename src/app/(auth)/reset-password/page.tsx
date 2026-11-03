import Link from 'next/link';
import { resetPasswordAction } from '@/server/actions/password';
import { FormShell } from '@/components/form-shell';

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string; error?: string }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token, error } = await searchParams;

  if (!token || error) {
    return (
      <main className="mx-auto max-w-sm space-y-4 p-8">
        <h1 className="text-2xl font-bold">Link not valid</h1>
        <p className="text-sm text-gray-500">This reset link is invalid or has expired.</p>
        <Link href="/forgot-password" className="text-sm underline">
          Ask for a new link
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-sm space-y-6 p-8">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <FormShell action={resetPasswordAction.bind(null, token)} submitLabel="Save password">
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          className="block w-full rounded border p-2"
        />
      </FormShell>
    </main>
  );
}
