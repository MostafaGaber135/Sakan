'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { signUpAction, type AuthFormState } from '@/server/actions/auth';
import { Button } from '@/components/ui/button';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { StrengthMeter } from '@/components/auth/strength-meter';

const INITIAL_STATE: AuthFormState = {};
const EMAIL_TAKEN = 'An account with this email already exists.';

export function SignUpForm({ next, signInHref }: { next: string; signInHref: string }) {
  const [state, formAction, pending] = useActionState(signUpAction, INITIAL_STATE);
  const [password, setPassword] = useState('');
  const emailError = state.fieldErrors?.email?.[0];
  const passwordError = state.fieldErrors?.password?.[0];

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name={NEXT_PARAM} value={next} />
      <div className="flex flex-col gap-4">
        <Field label="Full name" error={state.fieldErrors?.name?.[0]}>
          <Input name="name" autoComplete="name" defaultValue={state.values?.name} required />
        </Field>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sign-up-email" className="text-sm font-medium">
            Email
          </label>
          <Input
            id="sign-up-email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            invalid={Boolean(emailError)}
            aria-invalid={Boolean(emailError) || undefined}
            required
          />
          {emailError && (
            <FieldError>
              {emailError}{' '}
              {emailError === EMAIL_TAKEN && <Link href={signInHref}>Sign in instead</Link>}
            </FieldError>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="sign-up-password" className="text-sm font-medium">
            Password
          </label>
          <Input
            id="sign-up-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            invalid={Boolean(passwordError)}
            aria-describedby="sign-up-password-strength"
            required
          />
          {passwordError ? (
            <FieldError>{passwordError}</FieldError>
          ) : (
            <StrengthMeter password={password} id="sign-up-password-strength" />
          )}
        </div>
      </div>
      {state.error && <p className="text-sm text-danger-text">{state.error}</p>}
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        Create account
      </Button>
    </form>
  );
}
