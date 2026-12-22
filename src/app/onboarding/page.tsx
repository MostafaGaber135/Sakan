import { redirect } from 'next/navigation';
import { Building2, Mail } from 'lucide-react';
import { requireUser } from '@/server/auth/session';
import { getDictionary, getLocale } from '@/server/i18n';
import { listInvitationsForEmail } from '@/server/services/invitation';
import { listWorkspacesForUser } from '@/server/services/workspace';
import { formatCairoDateTime } from '@/lib/format';
import { firstParam } from '@/lib/search-params';
import { HOME_PATH, ONBOARDING_PATH } from '@/lib/paths';
import { AuthFrame } from '@/components/auth/auth-frame';
import { AuthHeading } from '@/components/auth/auth-heading';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { InvitationBanner } from '@/components/workspaces/invitation-banner';
import { FirstWorkspaceForm } from '@/components/workspaces/first-workspace-form';

const STEPS = ['create', 'invite'] as const;
type Step = (typeof STEPS)[number] | null;

function stepOf(value: string | undefined): Step {
  return STEPS.find((step) => step === value) ?? null;
}

/** For anyone signed in who is not in a workspace yet, however they signed up. */
export default async function OnboardingPage({ searchParams }: PageProps<'/onboarding'>) {
  const user = await requireUser();
  if ((await listWorkspacesForUser(user.id)).length > 0) {
    redirect(HOME_PATH);
  }
  const [dictionary, locale, invitations, search] = await Promise.all([
    getDictionary(),
    getLocale(),
    listInvitationsForEmail(user.email),
    searchParams,
  ]);
  const text = dictionary.workspaces.onboarding;
  const homeText = dictionary.workspaces.home;
  const step = stepOf(firstParam(search, 'step'));

  const invitationList = invitations.length > 0 && (
    <section className="flex flex-col gap-3" aria-labelledby="onboarding-invitations">
      <div className="flex flex-col gap-0.5">
        <h2 id="onboarding-invitations" className="text-h3">
          {text.invitationsTitle}
        </h2>
        <p className="text-sm text-text-3">{text.invitationsBody}</p>
      </div>
      <Card className="overflow-hidden">
        <ul>
          {invitations.map((invitation) => (
            <InvitationBanner
              key={invitation.id}
              token={invitation.token}
              title={homeText.invitedYou(invitation.invitedBy.name, invitation.workspace.name)}
              meta={homeText.invitationMeta(
                dictionary.roles[invitation.role],
                formatCairoDateTime(invitation.expiresAt, locale),
              )}
            />
          ))}
        </ul>
      </Card>
    </section>
  );
  const back = (
    <ButtonLink href={ONBOARDING_PATH} variant="ghost" block>
      {text.back}
    </ButtonLink>
  );

  return (
    <AuthFrame>
      <AuthHeading title={text.title} description={text.description} />
      {step === 'create' ? (
        <>
          <FirstWorkspaceForm />
          {back}
        </>
      ) : step === 'invite' ? (
        <>
          {invitationList || (
            <Alert
              tone="info"
              icon={Mail}
              title={text.noInvitationTitle}
              body={text.noInvitationBody(user.email)}
            />
          )}
          {back}
        </>
      ) : (
        <>
          {invitationList}
          <div className="flex flex-col gap-3">
            <ButtonLink
              href={`${ONBOARDING_PATH}?step=create`}
              variant={invitations.length > 0 ? 'secondary' : 'primary'}
              size="lg"
              block
              icon={Building2}
            >
              {text.create}
            </ButtonLink>
            <ButtonLink href={`${ONBOARDING_PATH}?step=invite`} size="lg" block icon={Mail}>
              {text.haveInvitation}
            </ButtonLink>
          </div>
        </>
      )}
    </AuthFrame>
  );
}
