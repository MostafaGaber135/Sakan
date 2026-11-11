import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CheckCircle2, Info } from 'lucide-react';
import { getSession } from '@/server/auth/session';
import { getDictionary } from '@/server/i18n';
import { NEXT_PARAM, safeNextPath } from '@/lib/auth-ui';
import { firstParam, withParams } from '@/lib/search-params';
import { Alert } from '@/components/ui/alert';
import { AuthHeading } from '@/components/auth/auth-heading';
import { SignInForm } from './sign-in-form';

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const search = await searchParams;
  const next = safeNextPath(firstParam(search, NEXT_PARAM));
  if (await getSession()) {
    redirect(next);
  }

  const text = (await getDictionary()).auth.signIn;
  const passwordReset = firstParam(search, 'reset') === 'done';
  const accountDeleted = firstParam(search, 'deleted') === '1';

  return (
    <>
      <AuthHeading title={text.title} description={text.description} />
      {passwordReset && (
        <Alert
          tone="success"
          icon={CheckCircle2}
          title={text.passwordChangedTitle}
          body={text.passwordChangedBody}
        />
      )}
      {accountDeleted && (
        <Alert tone="info" icon={Info} title={text.deletedTitle} body={text.deletedBody} />
      )}
      <SignInForm next={next} />
      <p className="text-center text-sm text-text-3">
        {text.newHere}{' '}
        <Link href={withParams('/sign-up', {}, { [NEXT_PARAM]: next === '/' ? null : next })}>
          {text.createAccount}
        </Link>
      </p>
    </>
  );
}
