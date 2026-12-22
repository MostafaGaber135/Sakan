'use client';

import Link from 'next/link';
import { useActionState, useState, type ReactNode } from 'react';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { signUpSchema } from '@/lib/validators/auth';
import { signUpAction, type AuthFormState } from '@/server/actions/auth';
import { Button } from '@/components/ui/button';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { StrengthMeter } from '@/components/auth/strength-meter';
import { ShakeOnError } from '@/components/motion/shake-on-error';
import { AuthHeading } from '@/components/auth/auth-heading';
import { VerifyEmailNotice } from '@/components/auth/verify-email-notice';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';

const INITIAL_STATE: AuthFormState = {};

type SignUpFormProps = { next: string; signInHref: string; google?: ReactNode };

export function SignUpForm({ next, signInHref, google }: SignUpFormProps) {
  const [state, formAction, pending] = useActionState(signUpAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(signUpSchema);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const emailError = errorFor('email', state.fieldErrors);
  const passwordError = errorFor('password', state.fieldErrors);
  const text = useDictionary().auth;

  if (state.verifyEmail) {
    return <VerifyEmailNotice email={state.verifyEmail} next={next} reason="signed-up" />;
  }

  return (
    <>
      <AuthHeading title={text.signUp.title} description={text.signUp.description} />
      {google}
      <form action={formAction} {...formProps} className="flex flex-col gap-6">
        <input type="hidden" name={NEXT_PARAM} value={next} />
        <div className="flex flex-col gap-4">
          <Field label={text.signUp.fullName} error={errorFor('name', state.fieldErrors)}>
            <Input name="name" autoComplete="name" defaultValue={state.values?.name} required />
          </Field>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sign-up-email" className="text-sm font-medium">
              {text.email}
            </label>
            <ShakeOnError error={emailError}>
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
            </ShakeOnError>
            {emailError && <FieldError>{emailError}</FieldError>}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sign-up-password" className="text-sm font-medium">
              {text.password}
            </label>
            <ShakeOnError error={passwordError}>
              <PasswordInput
                id="sign-up-password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                invalid={Boolean(passwordError)}
                aria-invalid={Boolean(passwordError) || undefined}
                aria-describedby="sign-up-password-strength"
                required
              />
            </ShakeOnError>
            {passwordError && <FieldError>{passwordError}</FieldError>}
            <StrengthMeter password={password} id="sign-up-password-strength" />
          </div>
          <Field
            label={text.signUp.confirmPassword}
            error={errorFor('confirmPassword', state.fieldErrors)}
          >
            <PasswordInput
              name="confirmPassword"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
            />
          </Field>
        </div>
        {state.error && (
          <p className="text-sm text-danger-text">
            <Message text={state.error} />
          </p>
        )}
        <Button type="submit" variant="primary" size="lg" block loading={pending}>
          {text.signUp.submit}
        </Button>
      </form>
      <p className="text-center text-sm text-text-3">
        {text.signUp.haveAccount} <Link href={signInHref}>{text.signUp.signIn}</Link>
      </p>
    </>
  );
}
