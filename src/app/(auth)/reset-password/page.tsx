import { Clock } from 'lucide-react';
import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { firstParam } from '@/lib/search-params';
import { pluralize } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { AuthHeading } from '@/components/auth/auth-frame';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const search = await searchParams;
  const token = firstParam(search, 'token');

  if (!token || firstParam(search, 'error')) {
    return (
      <>
        <AuthHeading
          icon={Clock}
          iconTone="warning"
          title="This link has expired"
          description={`Reset links work for ${pluralize(PASSWORD_RESET_TTL_HOURS, 'hour')} and only once. Ask for a new one and use the latest email.`}
        />
        <div className="flex flex-col gap-2">
          <ButtonLink href="/forgot-password" variant="primary" size="lg" block>
            Send a new link
          </ButtonLink>
          <ButtonLink href="/sign-in" variant="ghost" block>
            Back to sign in
          </ButtonLink>
        </div>
      </>
    );
  }

  return (
    <>
      <AuthHeading title="Choose a new password" />
      <ResetPasswordForm token={token} />
    </>
  );
}
