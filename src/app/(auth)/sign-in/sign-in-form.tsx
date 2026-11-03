'use client';

import Link from 'next/link';
import { startTransition, useActionState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { signInSchema } from '@/lib/validators/auth';
import { signInAction, type AuthFormState } from '@/server/actions/auth';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { useFormValidation } from '@/components/ui/use-form-validation';

const INITIAL_STATE: AuthFormState = {};

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);
  const { formProps, validate, errorFor } = useFormValidation(signInSchema);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!validate(form)) {
      return;
    }
    const formData = new FormData(form);
    const password = form.elements.namedItem('password') as HTMLInputElement;
    password.value = '';
    startTransition(() => formAction(formData));
  }

  return (
    <form {...formProps} onSubmit={handleSubmit} className="flex flex-col gap-6">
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
        <Field label="Email" error={errorFor('email', state.fieldErrors)}>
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
          error={errorFor('password', state.fieldErrors)}
        >
          <PasswordInput name="password" autoComplete="current-password" required />
        </Field>
      </div>
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        Sign in
      </Button>
    </form>
  );
}
