import type { Metadata } from 'next';
import { ArrowRight, Mail } from 'lucide-react';
import { invitationShareMetadata } from '@/lib/share-metadata';
import { getSession } from '@/server/auth/session';
import { getDictionary, getLocale } from '@/server/i18n';
import { getAvatarUrl } from '@/server/services/profile';
import { getInvitationByToken } from '@/server/services/invitation';
import { signOutAction } from '@/server/actions/auth';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { formatCairoDate, formatCairoDateTime } from '@/lib/format';
import { isInvitationUsable } from '@/lib/invitations';
import type { Dictionary, Locale } from '@/lib/i18n';
import { HOME_PATH, invitationPath } from '@/lib/paths';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { AuthFrame } from '@/components/auth/auth-frame';
import { AuthHeading } from '@/components/auth/auth-heading';
import { WorkspaceMark } from '@/components/shell/brand';
import { AcceptInvitationActions } from '@/components/invitations/accept-invitation-card';

type Invitation = NonNullable<Awaited<ReturnType<typeof getInvitationByToken>>>;

// The link preview names the building and the inviter; an expired invitation keeps the
// plain Sakan card.
export async function generateMetadata({
  params,
}: PageProps<'/invitations/[token]'>): Promise<Metadata> {
  const invitation = await getInvitationByToken((await params).token);
  if (!invitation || !isInvitationUsable(invitation)) {
    return {};
  }
  return invitationShareMetadata({
    inviterName: invitation.invitedBy.name,
    inviterLocale: invitation.invitedBy.locale,
    workspaceName: invitation.workspace.name,
  });
}
type Text = Dictionary['workspaces']['invitation'];

function firstName(name: string) {
  return name.split(' ')[0];
}

function NotYou({ email, text }: { email: string; text: Text }) {
  return (
    <form action={signOutAction} className="text-xs text-text-3">
      {text.signedInAs(email)}{' '}
      <button type="submit" className="cursor-pointer font-medium text-accent-text hover:underline">
        {text.notYou}
      </button>
    </form>
  );
}

type NoLongerValidProps = { invitation: Invitation | null; text: Text; locale: Locale };

function NoLongerValid({ invitation, text, locale }: NoLongerValidProps) {
  const description = invitation
    ? text.expiredOn(formatCairoDate(invitation.expiresAt, locale), invitation.invitedBy.name)
    : text.expiredGeneric;
  return (
    <>
      <AuthHeading icon={Mail} title={text.noLongerValidTitle} description={description} />
      <ButtonLink href={HOME_PATH} size="lg" block>
        {text.goToWorkspaces}
      </ButtonLink>
    </>
  );
}

function SignInFirst({ token, text }: { token: string; text: Text }) {
  const next = `?${NEXT_PARAM}=${encodeURIComponent(invitationPath(token))}`;
  return (
    <>
      <AuthHeading icon={Mail} title={text.invitedTitle} description={text.invitedBody} />
      <div className="flex flex-col gap-2">
        <ButtonLink href={`/sign-in${next}`} variant="primary" size="lg" block>
          {text.signIn}
        </ButtonLink>
        <ButtonLink href={`/sign-up${next}`} variant="ghost" block>
          {text.createAccount}
        </ButtonLink>
      </div>
    </>
  );
}

type DetailsProps = {
  invitation: Invitation;
  email: string;
  dictionary: Dictionary;
  locale: Locale;
};

function InvitationDetails({ invitation, email, dictionary, locale }: DetailsProps) {
  const text = dictionary.workspaces.invitation;
  // Isolated, so an Arabic name or address keeps its word order inside English text.
  const place = [invitation.workspace.name, invitation.workspace.address]
    .filter(Boolean)
    .map((part) => `\u2068${part}\u2069`)
    .join(' · ');
  const role = dictionary.roles[invitation.role].toLowerCase();
  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar
          name={invitation.invitedBy.name}
          src={getAvatarUrl(invitation.invitedBy)}
          size="lg"
        />
        <ArrowRight size={18} strokeWidth={2} aria-hidden className="icon-flip text-text-3" />
        <WorkspaceMark name={invitation.workspace.name} large />
      </div>
      <AuthHeading
        title={text.joinTitle(
          firstName(invitation.invitedBy.name),
          invitation.workspace.name,
          dictionary.labels.roleWithArticle[invitation.role],
        )}
        description={text.joinBody(place, role, dictionary.labels.roleDuties[invitation.role])}
      />
      <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-text-3">{text.invitedEmail}</dt>
        <dd className="font-medium">
          <span className="latin-digits">{invitation.email}</span>
        </dd>
        <dt className="text-text-3">{text.expires}</dt>
        <dd>{formatCairoDateTime(invitation.expiresAt, locale)}</dd>
      </dl>
      <AcceptInvitationActions token={invitation.token} />
      <NotYou email={email} text={text} />
    </>
  );
}

export default async function InvitationPage({ params }: PageProps<'/invitations/[token]'>) {
  const { token } = await params;
  const [session, dictionary, locale] = await Promise.all([
    getSession(),
    getDictionary(),
    getLocale(),
  ]);
  const text = dictionary.workspaces.invitation;
  if (!session) {
    return (
      <AuthFrame>
        <SignInFirst token={token} text={text} />
      </AuthFrame>
    );
  }

  const invitation = await getInvitationByToken(token);
  if (!invitation || !isInvitationUsable(invitation)) {
    return (
      <AuthFrame>
        <NoLongerValid invitation={invitation} text={text} locale={locale} />
      </AuthFrame>
    );
  }

  if (invitation.email !== session.user.email.toLowerCase()) {
    return (
      <AuthFrame>
        <AuthHeading
          icon={Mail}
          title={text.otherAccountTitle}
          description={text.otherAccountBody}
        />
        <ButtonLink href={HOME_PATH} size="lg" block>
          {text.goToWorkspaces}
        </ButtonLink>
        <NotYou email={session.user.email} text={text} />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <InvitationDetails
        invitation={invitation}
        email={session.user.email}
        dictionary={dictionary}
        locale={locale}
      />
    </AuthFrame>
  );
}
