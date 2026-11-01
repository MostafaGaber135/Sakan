'use client';

import { startTransition, useActionState, type FormEvent } from 'react';
import type { FormState } from '@/lib/form-state';
import { createInvitationAction } from '@/server/actions/invitation';

const initialState: FormState = {};

export function InviteMemberForm({ workspaceId }: { workspaceId: string }) {
  const [state, formAction, pending] = useActionState(
    createInvitationAction.bind(null, workspaceId),
    initialState,
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border p-4">
      <h2 className="font-medium">Invite a member</h2>

      <div>
        <input
          name="email"
          type="email"
          placeholder="Email"
          className="w-full rounded border p-2"
        />
        {state.fieldErrors?.email && (
          <p className="text-sm text-red-500">{state.fieldErrors.email[0]}</p>
        )}
      </div>

      <div>
        <select name="role" defaultValue="RESIDENT" className="w-full rounded border bg-black p-2">
          <option value="RESIDENT">Resident</option>
          <option value="STAFF">Staff</option>
          <option value="TREASURER">Treasurer</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>

      {state.error && <p className="text-sm text-red-500">{state.error}</p>}
      {state.success && (
        <p className="text-sm text-green-500">{state.message ?? 'Invitation created.'}</p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded bg-white px-4 py-2 text-black disabled:opacity-50"
      >
        {pending ? 'Creating...' : 'Create invitation'}
      </button>
    </form>
  );
}
