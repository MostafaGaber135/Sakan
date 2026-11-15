'use client';

import Link from 'next/link';
import { useActionState, useEffect, useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { OTP_TTL_MINUTES } from '@/lib/auth-policy';
import { requestPasswordResetAction } from '@/server/actions/password';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { requestPasswordResetSchema } from '@/lib/validators/auth';
import { useDictionary } from '@/components/i18n/locale-provider';
import { AuthHeading } from './auth-heading';
import { ResetPasswordForm } from './reset-password-form';

const INITIAL_STATE: FormState = {};
const RESEND_SECONDS = 60;
const SECONDS_PER_MINUTE = 60;
const TICK_MS = 1000;

function formatCountdown(seconds: number) {
  const rest = String(seconds % SECONDS_PER_MINUTE).padStart(2, '0');
  return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${rest}`;
}

function useCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(0);
  useEffect(() => {
    if (secondsLeft <= 0) {
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((left) => left - 1), TICK_MS);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);
  return { secondsLeft, restart: () => setSecondsLeft(RESEND_SECONDS) };
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { secondsLeft, restart } = useCountdown();
  const { formProps, errorFor } = useFormValidation(requestPasswordResetSchema);
  const text = useDictionary().auth;
  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const result = await requestPasswordResetAction(previous, formData);
      if (result.success) {
        setSent(true);
        restart();
      }
      return result;
    },
    INITIAL_STATE,
  );

  if (sent) {
    return (
      <div className="flex flex-col gap-6">
        <AuthHeading
          icon={Mail}
          title={text.forgot.sentTitle}
          description={
            <>
              {text.forgot.sentBefore} <span className="font-semibold text-text">{email}</span>
              {text.forgot.sentAfter(OTP_TTL_MINUTES)}
            </>
          }
        />
        <ResetPasswordForm email={email} />
        <form action={formAction} className="flex flex-col gap-2">
          <input type="hidden" name="email" value={email} />
          <Button type="submit" variant="ghost" block loading={pending} disabled={secondsLeft > 0}>
            {secondsLeft > 0 ? text.forgot.resendIn(formatCountdown(secondsLeft)) : text.resendCode}
          </Button>
          <Link
            href="/sign-in"
            className="py-2 text-center text-text-2 no-underline hover:text-text"
          >
            {text.backToSignIn}
          </Link>
        </form>
      </div>
    );
  }

  return (
    <form action={formAction} {...formProps} className="flex flex-col gap-6">
      <Link href="/sign-in" className="flex items-center gap-1 self-start text-sm no-underline">
        <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="icon-flip" />
        {text.backToSignIn}
      </Link>
      <AuthHeading title={text.forgot.title} description={text.forgot.description} />
      <Field label={text.email} error={errorFor('email', state.fieldErrors) ?? state.error}>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        {text.forgot.submit}
      </Button>
    </form>
  );
}
