'use client';

import { useActionState, useState } from 'react';
import { Info } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth-policy';
import { resetPasswordAction } from '@/server/actions/password';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

const INITIAL_STATE: FormState = {};
const MISMATCH = "Passwords don't match.";

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, formAction, pending] = useActionState(
    resetPasswordAction.bind(null, token),
    INITIAL_STATE,
  );
  const mismatch = repeat !== '' && repeat !== password;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Field
          label="New password"
          helper={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          error={errors.password?.[0]}
        >
          <Input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>
        <Field
          label="Repeat new password"
          error={mismatch ? MISMATCH : errors.confirmPassword?.[0]}
        >
          <Input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
            required
          />
        </Field>
      </div>
      <Alert tone="neutral" icon={Info} title="You'll be signed out on every other device." />
      {state.error && <p className="text-sm text-danger-text">{state.error}</p>}
      <Button type="submit" variant="primary" size="lg" block loading={pending} disabled={mismatch}>
        Set new password
      </Button>
    </form>
  );
}
