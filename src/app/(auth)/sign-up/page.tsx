import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { firstParam, withParams } from '@/lib/search-params';
import { AuthHeading } from '@/components/auth/auth-frame';
import { SignUpForm } from './sign-up-form';

export default async function SignUpPage({ searchParams }: PageProps<'/sign-up'>) {
  const search = await searchParams;
  const next = safeNextPath(firstParam(search, NEXT_PARAM));
  if (await getSession()) {
    redirect(next);
  }
  const signInHref = withParams('/sign-in', {}, { [NEXT_PARAM]: next === '/' ? null : next });

  return (
    <>
      <AuthHeading
        title="Create your account"
        description="You'll join a building with an invitation link, or create one."
      />
      <SignUpForm next={next} signInHref={signInHref} />
      <p className="text-center text-sm text-text-3">
        Already have an account? <Link href={signInHref}>Sign in</Link>
      </p>
    </>
  );
}
