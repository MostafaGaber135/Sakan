import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { SignInForm } from './sign-in-form';

type SignInPageProps = {
  searchParams: Promise<{ reset?: string; deleted?: string }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const session = await getSession();
  if (session) redirect('/');

  const { reset, deleted } = await searchParams;

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-bold">Sign in</h1>
      {reset === 'done' && (
        <p className="mb-4 text-sm text-green-700">Password changed. Sign in with the new one.</p>
      )}
      {deleted === '1' && <p className="mb-4 text-sm text-green-700">Your account was deleted.</p>}
      <SignInForm />
      <p className="mt-4 text-sm">
        Don&apos;t have an account?{' '}
        <Link href="/sign-up" className="underline">
          Create one
        </Link>
      </p>
      <Link href="/forgot-password" className="block text-sm underline">
        Forgot your password?
      </Link>
    </main>
  );
}
