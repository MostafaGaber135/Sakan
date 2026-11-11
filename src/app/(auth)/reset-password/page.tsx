import { Clock } from 'lucide-react';
import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { firstParam } from '@/lib/search-params';
import { getDictionary } from '@/server/i18n';
import { ButtonLink } from '@/components/ui/button';
import { AuthHeading } from '@/components/auth/auth-heading';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const search = await searchParams;
  const token = firstParam(search, 'token');
  const text = (await getDictionary()).auth;

  if (!token || firstParam(search, 'error')) {
    return (
      <>
        <AuthHeading
          icon={Clock}
          iconTone="warning"
          title={text.reset.expiredTitle}
          description={text.reset.expiredBody(PASSWORD_RESET_TTL_HOURS)}
        />
        <div className="flex flex-col gap-2">
          <ButtonLink href="/forgot-password" variant="primary" size="lg" block>
            {text.reset.sendNewLink}
          </ButtonLink>
          <ButtonLink href="/sign-in" variant="ghost" block>
            {text.backToSignIn}
          </ButtonLink>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading title={text.reset.title} />
      <ResetPasswordForm token={token} />
    </>
  );
}
