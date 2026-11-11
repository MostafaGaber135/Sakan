'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { MailCheck } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { VERIFICATION_TTL_HOURS } from '@/lib/auth-policy';
import { SIGN_IN_PATH } from '@/lib/paths';
import { resendVerificationAction } from '@/server/actions/auth';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { AuthHeading } from './auth-heading';

const INITIAL_STATE: FormState = {};

type VerifyEmailNoticeProps = {
  email: string;
  next: string;
  reason: 'signed-up' | 'unverified';
};

export function VerifyEmailNotice({ email, next, reason }: VerifyEmailNoticeProps) {
  const [state, formAction, pending] = useActionState(resendVerificationAction, INITIAL_STATE);
  const text = useDictionary().auth;
  const copy =
    reason === 'signed-up'
      ? { title: text.verify.signedUpTitle, lead: text.verify.signedUpLead }
      : { title: text.verify.unverifiedTitle, lead: text.verify.unverifiedLead };
  const status = state.error ?? state.message;

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        icon={MailCheck}
        title={copy.title}
        description={
          <>
            {copy.lead} <span className="font-semibold text-text">{email}</span>.{' '}
            {text.verify.openIt(VERIFICATION_TTL_HOURS)}
          </>
        }
      />
      <form action={formAction} className="flex flex-col gap-2">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name={NEXT_PARAM} value={next} />
        <Button type="submit" size="lg" block loading={pending} disabled={state.success}>
          {state.success ? text.linkSent : text.resendLink}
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
      <p className="text-xs text-text-3">{text.verify.cantFind(email)}</p>
    </div>
  );
}
