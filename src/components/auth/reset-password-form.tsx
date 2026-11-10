'use client';

import { useActionState, useState } from 'react';
import { Info } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { resetPasswordSchema } from '@/lib/validators/auth';
import { resetPasswordAction } from '@/server/actions/password';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { StrengthMeter } from '@/components/auth/strength-meter';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';

const INITIAL_STATE: FormState = {};

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [state, formAction, pending] = useActionState(
    resetPasswordAction.bind(null, token),
    INITIAL_STATE,
  );
  const { formProps, errorFor } = useFormValidation(resetPasswordSchema);
  const text = useDictionary().auth.reset;

  return (
    <form action={formAction} {...formProps} className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Field label={text.newPassword} error={errorFor('password', state.fieldErrors)}>
            <PasswordInput
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </Field>
          <StrengthMeter password={password} />
        </div>
        <Field label={text.repeatPassword} error={errorFor('confirmPassword', state.fieldErrors)}>
          <PasswordInput
            name="confirmPassword"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        </Field>
      </div>
      <Alert tone="neutral" icon={Info} title={text.signOutEverywhere} />
      {state.error && (
        <p className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        {text.submit}
      </Button>
    </form>
  );
}
