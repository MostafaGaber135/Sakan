'use client';

import { useActionState } from 'react';
import { signUpAction, type AuthFormState } from '@/server/actions/auth';

const initialState: AuthFormState = {};

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm">
          Name
        </label>
        <input id="name" name="name" className="w-full rounded border p-2" />
        {state.fieldErrors?.name && (
          <p className="text-sm text-red-500">{state.fieldErrors.name[0]}</p>
        )}
      </div>

      <div>
        <label htmlFor="email" className="block text-sm">
          Email
        </label>
        <input id="email" name="email" type="email" className="w-full rounded border p-2" />
        {state.fieldErrors?.email && (
          <p className="text-sm text-red-500">{state.fieldErrors.email[0]}</p>
        )}
      </div>

      <div>
        <label htmlFor="password" className="block text-sm">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className="w-full rounded border p-2"
        />
        {state.fieldErrors?.password && (
          <p className="text-sm text-red-500">{state.fieldErrors.password[0]}</p>
        )}
      </div>

      {state.error && <p className="text-sm text-red-500">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded bg-white p-2 text-black disabled:opacity-50"
      >
        {pending ? 'Creating account...' : 'Create account'}
      </button>
    </form>
  );
}
