import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { SignUpForm } from './sign-up-form';

export default async function SignUpPage() {
  const session = await getSession();
  if (session) redirect('/');

  return (
    <main className="mx-auto max-w-sm p-8">
      <h1 className="mb-6 text-2xl font-bold">Create account</h1>
      <SignUpForm />
      <p className="mt-4 text-sm">
        Already have an account?{' '}
        <Link href="/sign-in" className="underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
