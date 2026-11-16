'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { MailCheck } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { OTP_TTL_MINUTES } from '@/lib/auth-policy';
import { SIGN_IN_PATH } from '@/lib/paths';
import { verifyEmailCodeSchema } from '@/lib/validators/auth';
import { resendVerificationAction, verifyEmailCodeAction } from '@/server/actions/auth';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { AuthHeading } from './auth-heading';
import { CodeInput } from './code-input';

const INITIAL_STATE: FormState = {};

type VerifyEmailNoticeProps = {
  email: string;
  next: string;
  reason: 'signed-up' | 'unverified';
};

function VerifyCodeForm({ email, next }: { email: string; next: string }) {
  const [state, formAction, pending] = useActionState(verifyEmailCodeAction, INITIAL_STATE);
  const { formProps, errorFor, formError } = useFormValidation(verifyEmailCodeSchema);
  const text = useDictionary().auth;

  return (
    <form action={formAction} {...formProps} className="flex flex-col gap-4">
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name={NEXT_PARAM} value={next} />
      <Field
        label={text.code}
        error={errorFor('code', state.fieldErrors) ?? formError(state.error)}
      >
        <CodeInput required autoFocus />
      </Field>
      <Button type="submit" variant="primary" size="lg" block loading={pending}>
        {text.verify.submit}
      </Button>
    </form>
  );
}

function ResendCodeForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(resendVerificationAction, INITIAL_STATE);
  const text = useDictionary().auth;
  const status = state.error ?? state.message;

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      <Button type="submit" variant="ghost" block loading={pending} disabled={state.success}>
        {state.success ? text.codeSent : text.resendCode}
      </Button>
      {status && (
        <p
          role="status"
          className={state.error ? 'text-sm text-danger-text' : 'text-sm text-text-3'}
        >
          <Message text={status} />
        </p>
      )}
      <Link
        href={SIGN_IN_PATH}
        className="py-2 text-center text-text-2 no-underline hover:text-text"
      >
        {text.backToSignIn}
      </Link>
    </form>
  );
}

export function VerifyEmailNotice({ email, next, reason }: VerifyEmailNoticeProps) {
  const text = useDictionary().auth;
  const copy =
    reason === 'signed-up'
      ? { title: text.verify.signedUpTitle, lead: text.verify.signedUpLead }
      : { title: text.verify.unverifiedTitle, lead: text.verify.unverifiedLead };

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        icon={MailCheck}
        title={copy.title}
        description={
          <>
            {copy.lead} <span className="font-semibold text-text">{email}</span>.{' '}
            {text.verify.enterIt(OTP_TTL_MINUTES)}
          </>
        }
      />
      <VerifyCodeForm email={email} next={next} />
      <ResendCodeForm email={email} />
      <p className="text-xs text-text-3">{text.verify.cantFind(email)}</p>
    </div>
  );
}
