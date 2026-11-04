'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { MailCheck } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { NEXT_PARAM } from '@/lib/auth-ui';
import { VERIFICATION_TTL_HOURS } from '@/lib/auth-policy';
import { SIGN_IN_PATH } from '@/lib/paths';
import { pluralize } from '@/lib/text';
import { resendVerificationAction } from '@/server/actions/auth';
import { Button } from '@/components/ui/button';
import { AuthHeading } from './auth-frame';

const INITIAL_STATE: FormState = {};

type VerifyEmailNoticeProps = {
  email: string;
  next: string;
  reason: 'signed-up' | 'unverified';
};

const COPY = {
  'signed-up': {
    title: 'Check your inbox',
    lead: 'We sent an activation link to',
  },
  unverified: {
    title: 'Confirm your email first',
    lead: 'Your account is not activated yet. We just sent a new link to',
  },
} as const;

export function VerifyEmailNotice({ email, next, reason }: VerifyEmailNoticeProps) {
  const [state, formAction, pending] = useActionState(resendVerificationAction, INITIAL_STATE);
  const copy = COPY[reason];

  return (
    <div className="flex flex-col gap-6">
      <AuthHeading
        icon={MailCheck}
        title={copy.title}
        description={
          <>
            {copy.lead} <span className="font-semibold text-text">{email}</span>. Open it to
            activate your account — the link works for {pluralize(VERIFICATION_TTL_HOURS, 'hour')}.
          </>
        }
      />
      <form action={formAction} className="flex flex-col gap-2">
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name={NEXT_PARAM} value={next} />
        <Button type="submit" size="lg" block loading={pending} disabled={state.success}>
          {state.success ? 'Link sent' : 'Resend link'}
        </Button>
        {(state.message || state.error) && (
          <p
            role="status"
            className={state.error ? 'text-sm text-danger-text' : 'text-sm text-text-3'}
          >
            {state.error ?? state.message}
          </p>
        )}
        <Link
          href={SIGN_IN_PATH}
          className="py-2 text-center text-text-2 no-underline hover:text-text"
        >
          Back to sign in
        </Link>
      </form>
      <p className="text-xs text-text-3">
        Can&apos;t find it? Check your spam folder, or make sure {email} is spelled right.
      </p>
    </div>
  );
}
