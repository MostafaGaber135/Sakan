import { redirect } from 'next/navigation';
import { getSession } from '@/server/auth/session';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { firstParam, withParams } from '@/lib/search-params';
import { googleSignInEnabled } from '@/server/auth/google';
import { GoogleSignIn } from '@/components/auth/google-sign-in';
import { SignUpForm } from './sign-up-form';

export default async function SignUpPage({ searchParams }: PageProps<'/sign-up'>) {
  const search = await searchParams;
  const next = safeNextPath(firstParam(search, NEXT_PARAM));
  if (await getSession()) {
    redirect(next);
  }
  const signInHref = withParams('/sign-in', {}, { [NEXT_PARAM]: next === '/' ? null : next });

  return (
    <SignUpForm
      next={next}
      signInHref={signInHref}
      google={googleSignInEnabled() ? <GoogleSignIn next={next} /> : null}
    />
  );
}
