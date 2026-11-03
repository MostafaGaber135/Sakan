import Link from 'next/link';
import { requestPasswordResetAction } from '@/server/actions/password';
import { FormShell } from '@/components/form-shell';

export default function ForgotPasswordPage() {
  return (
    <main className="mx-auto max-w-sm space-y-6 p-8">
      <h1 className="text-2xl font-bold">Forgot your password?</h1>
      <p className="text-sm text-gray-500">
        Enter your email and we will send you a link to choose a new password.
      </p>
      <FormShell action={requestPasswordResetAction} submitLabel="Send reset link">
        <input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          className="block w-full rounded border p-2"
        />
      </FormShell>
      <Link href="/sign-in" className="block text-sm underline">
        Back to sign in
      </Link>
    </main>
  );
}
