import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckCircle2, Info } from 'lucide-react';
import { getSession } from '@/server/auth/session';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { firstParam, withParams } from '@/lib/search-params';
import { Alert } from '@/components/ui/alert';
import { AuthHeading } from '@/components/auth/auth-frame';
import { SignInForm } from './sign-in-form';

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const search = await searchParams;
  const next = safeNextPath(firstParam(search, NEXT_PARAM));
  if (await getSession()) {
    redirect(next);
  }

  const passwordReset = firstParam(search, 'reset') === 'done';
  const accountDeleted = firstParam(search, 'deleted') === '1';

  return (
    <>
      <AuthHeading title="Sign in to Sakan" description="Use the email your building invited." />
      {passwordReset && (
        <Alert
          tone="success"
          icon={CheckCircle2}
          title="Password changed"
          body="Sign in with your new password. Your other devices were signed out."
        />
      )}
      {accountDeleted && (
        <Alert
          tone="info"
          icon={Info}
          title="Account deleted"
          body="Your personal details are gone. Payments and expenses you recorded stay in the books as “Deleted user”."
        />
      )}
      <SignInForm next={next} />
      <p className="text-center text-sm text-text-3">
        New to Sakan?{' '}
        <Link href={withParams('/sign-up', {}, { [NEXT_PARAM]: next === '/' ? null : next })}>
          Create an account
        </Link>
      </p>
    </>
  );
}
