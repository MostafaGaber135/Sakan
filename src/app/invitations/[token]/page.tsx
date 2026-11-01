import Link from 'next/link';
import { getSession } from '@/server/auth/session';
import { getInvitationByToken } from '@/server/services/invitation';
import { isInvitationUsable } from '@/lib/invitations';
import { AcceptInvitationForm } from '@/components/invitations/accept-invitation-form';

type InvitationPageProps = {
  params: Promise<{ token: string }>;
};

function InvitationMessage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-sm space-y-4 p-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      {children}
    </main>
  );
}

export default async function InvitationPage({ params }: InvitationPageProps) {
  const { token } = await params;
  const session = await getSession();

  if (!session) {
    return (
      <InvitationMessage title="You have been invited">
        <p className="text-gray-400">Sign in or create an account to view this invitation.</p>
        <p className="text-sm">
          <Link href="/sign-in" className="underline">
            Sign in
          </Link>
          {' · '}
          <Link href="/sign-up" className="underline">
            Create account
          </Link>
        </p>
        <p className="text-sm text-gray-500">Then open this link again.</p>
      </InvitationMessage>
    );
  }

  const invitation = await getInvitationByToken(token);

  if (!invitation || !isInvitationUsable(invitation)) {
    return (
      <InvitationMessage title="Invitation not available">
        <p className="text-gray-400">This invitation is invalid or has expired.</p>
      </InvitationMessage>
    );
  }

  if (invitation.email !== session.user.email.toLowerCase()) {
    return (
      <InvitationMessage title="Wrong account">
        <p className="text-gray-400">This invitation is for a different account.</p>
      </InvitationMessage>
    );
  }

  return (
    <InvitationMessage title={`Join ${invitation.workspace.name}`}>
      <p className="text-gray-400">You have been invited as {invitation.role}.</p>
      <AcceptInvitationForm token={token} />
    </InvitationMessage>
  );
}
