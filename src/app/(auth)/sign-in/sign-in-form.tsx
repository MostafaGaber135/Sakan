'use client';

import Link from 'next/link';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { signInAction, type AuthFormState } from '@/server/actions/auth';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

const INITIAL_STATE: AuthFormState = {};

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const password = form.elements.namedItem('password') as HTMLInputElement;
    password.value = '';
    startTransition(() => formAction(formData));
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {state.error && (
        <Alert
          tone="danger"
          icon={Lock}
          title={state.error}
          body="For your security we paused sign-in for a while."
        />
      )}
      <input type="hidden" name={NEXT_PARAM} value={next} />
      <div className="flex flex-col gap-4">
        <Field label="Email" error={state.fieldErrors?.email?.[0]}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            required
          />
        </Field>
        <Field
          label="Password"
          aside={
            <Link href="/forgot-password" className="text-sm">
              Forgot password?
            </Link>
          }
          error={state.fieldErrors?.password?.[0]}
        >
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
      </div>
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
