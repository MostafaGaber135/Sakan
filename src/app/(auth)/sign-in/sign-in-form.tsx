'use client';

import { startTransition, useActionState, type FormEvent } from 'react';
import { signInAction, type AuthFormState } from '@/server/actions/auth';

const initialState: AuthFormState = {};

export function SignInForm() {
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    const password = form.elements.namedItem('password') as HTMLInputElement;
    password.value = '';

    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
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
        {pending ? 'Signing in...' : 'Sign in'}
      </button>
    </form>
  );
}
