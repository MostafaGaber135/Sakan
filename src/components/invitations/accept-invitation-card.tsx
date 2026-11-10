'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useState, useTransition } from 'react';
import type { FormState } from '@/lib/form-state';
import { HOME_PATH } from '@/lib/paths';
import { acceptInvitationAction, declineInvitationAction } from '@/server/actions/invitation';
import { Button } from '@/components/ui/button';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';

const INITIAL_STATE: FormState = {};

export function AcceptInvitationActions({ token }: { token: string }) {
  const router = useRouter();
  const [declining, startDeclining] = useTransition();
  const [declineError, setDeclineError] = useState<string | null>(null);
  const text = useDictionary().workspaces.invitation;
  const [state, formAction, pending] = useActionState(
    acceptInvitationAction.bind(null, token),
    INITIAL_STATE,
  );

  function decline() {
    startDeclining(async () => {
      const result = await declineInvitationAction(token);
      if (result.error) {
        setDeclineError(result.error);
        return;
      }
      router.push(HOME_PATH);
    });
  }

  const error = state.error ?? declineError;
  return (
    <form action={formAction} className="flex flex-col gap-2">
      {error && (
        <p className="text-sm text-danger-text">
          <Message text={error} />
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        loading={pending}
        disabled={declining}
      >
        {text.acceptAndJoin}
      </Button>
      <Button variant="ghost" block loading={declining} disabled={pending} onClick={decline}>
        {text.decline}
      </Button>
    </form>
  );
}
