'use client';

import { useActionState } from 'react';
import { acceptInvitationAction, type InvitationFormState } from '@/server/actions/invitation';

const initialState: InvitationFormState = {};

export function AcceptInvitationForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    acceptInvitationAction.bind(null, token),
    initialState,
  );

  return (
    <form action={formAction} className="space-y-3">
      {state.error && <p className="text-sm text-red-500">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-white px-4 py-2 text-black disabled:opacity-50"
      >
        {pending ? 'Joining...' : 'Accept invitation'}
      </button>
    </form>
  );
}