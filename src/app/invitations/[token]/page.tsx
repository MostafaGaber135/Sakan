import { ArrowRight, Mail } from 'lucide-react';
import { getSession } from '@/server/auth/session';
import { getAvatarUrl } from '@/server/services/profile';
import { getInvitationByToken } from '@/server/services/invitation';
import { signOutAction } from '@/server/actions/auth';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { formatCairoDate, formatCairoDateTime } from '@/lib/format';
import { isInvitationUsable } from '@/lib/invitations';
import { ROLE_DUTIES, ROLE_WITH_ARTICLE } from '@/lib/labels';
import { HOME_PATH, invitationPath } from '@/lib/paths';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { AuthFrame, AuthHeading } from '@/components/auth/auth-frame';
import { WorkspaceMark } from '@/components/shell/brand';
import { AcceptInvitationActions } from '@/components/invitations/accept-invitation-card';

type Invitation = NonNullable<Awaited<ReturnType<typeof getInvitationByToken>>>;

function firstName(name: string) {
  return name.split(' ')[0];
}

function NotYou({ email }: { email: string }) {
  return (
    <form action={signOutAction} className="text-xs text-text-3">
      Signed in as {email} ·{' '}
      <button type="submit" className="cursor-pointer font-medium text-accent-text hover:underline">
        Not you?
      </button>
    </form>
  );
}

function NoLongerValid({ invitation }: { invitation: Invitation | null }) {
  const description = invitation
    ? `It expired on ${formatCairoDate(invitation.expiresAt)} or was already used. Ask ${invitation.invitedBy.name} to send a new one from Members.`
    : 'It expired or was already used. Ask the building admin to send a new one from Members.';
  return (
    <>
      <AuthHeading
        icon={Mail}
        title="This invitation is no longer valid"
        description={description}
      />
      <ButtonLink href={HOME_PATH} size="lg" block>
        Go to my workspaces
      </ButtonLink>
    </>
  );
}

function SignInFirst({ token }: { token: string }) {
  const next = `?${NEXT_PARAM}=${encodeURIComponent(invitationPath(token))}`;
  return (
    <>
      <AuthHeading
        icon={Mail}
        title="You've been invited to Sakan"
        description="Sign in or create an account with the email that was invited to see this invitation."
      />
      <div className="flex flex-col gap-2">
        <ButtonLink href={`/sign-in${next}`} variant="primary" size="lg" block>
          Sign in
        </ButtonLink>
        <ButtonLink href={`/sign-up${next}`} variant="ghost" block>
          Create an account
        </ButtonLink>
      </div>
    </>
  );
}

function InvitationDetails({ invitation, email }: { invitation: Invitation; email: string }) {
  const place = [invitation.workspace.name, invitation.workspace.address]
    .filter(Boolean)
    .join(' · ');
  const role = ROLE_WITH_ARTICLE[invitation.role];
  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar
          name={invitation.invitedBy.name}
          src={getAvatarUrl(invitation.invitedBy)}
          size="lg"
        />
        <ArrowRight size={16} strokeWidth={1.75} aria-hidden className="icon-flip text-text-3" />
        <WorkspaceMark name={invitation.workspace.name} large />
      </div>
      <AuthHeading
        title={`${firstName(invitation.invitedBy.name)} invited you to join ${invitation.workspace.name} as ${role}`}
        description={`${place}. As ${role.replace(/^(an?|the) /, '')} you'll ${ROLE_DUTIES[invitation.role]}.`}
      />
      <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-text-3">Invited email</dt>
        <dd className="font-medium">{invitation.email}</dd>
        <dt className="text-text-3">Expires</dt>
        <dd>{formatCairoDateTime(invitation.expiresAt)}</dd>
      </dl>
      <AcceptInvitationActions token={invitation.token} />
      <NotYou email={email} />
    </>
  );
}

export default async function InvitationPage({ params }: PageProps<'/invitations/[token]'>) {
  const { token } = await params;
  const session = await getSession();
  if (!session) {
    return (
      <AuthFrame>
        <SignInFirst token={token} />
      </AuthFrame>
    );
  }

  const invitation = await getInvitationByToken(token);
  if (!invitation || !isInvitationUsable(invitation)) {
    return (
      <AuthFrame>
        <NoLongerValid invitation={invitation} />
      </AuthFrame>
    );
  }

  if (invitation.email !== session.user.email.toLowerCase()) {
    return (
      <AuthFrame>
        <AuthHeading
          icon={Mail}
          title="This invitation is for another account"
          description="It was sent to a different email. Sign out and sign in with the invited email, or go back to your workspaces."
        />
        <ButtonLink href={HOME_PATH} size="lg" block>
          Go to my workspaces
        </ButtonLink>
        <NotYou email={session.user.email} />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame>
      <InvitationDetails invitation={invitation} email={session.user.email} />
    </AuthFrame>
  );
}
