'use client';

import { useActionState } from 'react';
import { createWorkspaceAction, type WorkspaceFormState } from '@/server/actions/workspace';

const initialState: WorkspaceFormState = {};

export function CreateWorkspaceForm() {
  const [state, formAction, pending] = useActionState(createWorkspaceAction, initialState);

  return (
    <form action={formAction} className="mb-8 space-y-3 rounded-lg border p-4">
      <h2 className="font-medium">New workspace</h2>

      <div>
        <input
          name="name"
          placeholder="Building name"
          defaultValue={state.values?.name}
          className="w-full rounded border p-2"
        />
        {state.fieldErrors?.name && (
          <p className="text-sm text-red-500">{state.fieldErrors.name[0]}</p>
        )}
      </div>

      <div>
        <input
          name="address"
          placeholder="Address (optional)"
          defaultValue={state.values?.address}
          className="w-full rounded border p-2"
        />
        {state.fieldErrors?.address && (
          <p className="text-sm text-red-500">{state.fieldErrors.address[0]}</p>
        )}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="rounded bg-white px-4 py-2 text-black disabled:opacity-50"
      >
        {pending ? 'Creating...' : 'Create'}
      </button>
    </form>
  );
}
