'use client';

import Link from 'next/link';
import { useActionState, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { PASSWORD_RESET_TTL_HOURS } from '@/lib/auth-policy';
import { requestPasswordResetAction } from '@/server/actions/password';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { requestPasswordResetSchema } from '@/lib/validators/auth';
import { useDictionary } from '@/components/i18n/locale-provider';
import { AuthHeading } from './auth-heading';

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
  const formRef = useRef<HTMLFormElement>(null);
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

  return (
    <form ref={formRef} action={formAction} {...formProps} className="flex flex-col gap-6">
      {sent ? (
        <>
          <input type="hidden" name="email" value={email} />
          <AuthHeading
            icon={Mail}
            title={text.forgot.sentTitle}
            description={
              <>
                {text.forgot.sentBefore} <span className="font-semibold text-text">{email}</span>
                {text.forgot.sentAfter(PASSWORD_RESET_TTL_HOURS)}
              </>
            }
          />
          <div className="flex flex-col gap-2">
            <Button type="submit" size="lg" block loading={pending} disabled={secondsLeft > 0}>
              {secondsLeft > 0
                ? text.forgot.resendIn(formatCountdown(secondsLeft))
                : text.resendLink}
            </Button>
            <Link
              href="/sign-in"
              className="py-2 text-center text-text-2 no-underline hover:text-text"
            >
              {text.backToSignIn}
            </Link>
          </div>
        </>
      ) : (
        <>
          <Link href="/sign-in" className="flex items-center gap-1 self-start text-sm no-underline">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="icon-flip" />
            {text.backToSignIn}
          </Link>
          <AuthHeading
            title={text.forgot.title}
            description={text.forgot.description}
          />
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
        </>
      )}
    </form>
  );
}
