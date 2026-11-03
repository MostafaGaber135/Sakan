'use client';

import { useActionState, useRef, useState } from 'react';
import { Check, Mail } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { changeEmailAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { changeEmailSchema } from '@/lib/validators/profile';
import { Pill } from '@/components/ui/pill';
import { useActionSuccess } from '@/components/ui/use-action-success';

const INITIAL_STATE: FormState = {};

export function EmailCard({ email, confirmed }: { email: string; confirmed: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [state, formAction, pending] = useActionState(changeEmailAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(changeEmailSchema);

  useActionSuccess(state, () => {
    setPendingEmail(draft.trim().toLowerCase());
    setDraft('');
  });

  return (
    <Card id="email" aria-labelledby="email-heading" className="scroll-mt-20">
      <CardHeader title={<span id="email-heading">Email</span>} />
      <div className="flex flex-col gap-5 p-5">
        <p className="flex flex-wrap items-center gap-3">
          <span className="font-medium">{email}</span>
          {confirmed ? (
            <Pill tone="success" icon={Check}>
              Confirmed
            </Pill>
          ) : (
            <Pill tone="warning">Unconfirmed</Pill>
          )}
          <span className="text-xs text-text-3">You sign in with this email</span>
        </p>
        {pendingEmail && (
          <Alert
            tone="info"
            icon={Mail}
            title={`Check your inbox to confirm ${pendingEmail}`}
            body={`Until you confirm, keep signing in with ${email}.`}
          />
        )}
        <form
          ref={formRef}
          action={formAction}
          {...formProps}
          className="flex flex-wrap items-start gap-2"
        >
          <Field
            label="New email"
            helper="We'll email a confirmation link to the new address."
            error={errorFor('newEmail', state.fieldErrors) ?? state.error}
            className="max-w-105 flex-[1_1_280px]"
          >
            <Input
              name="newEmail"
              type="email"
              placeholder="name@example.com"
              autoComplete="email"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              required
            />
          </Field>
          <Button type="submit" loading={pending} className="sm:mt-6">
            Change email
          </Button>
        </form>
      </div>
    </Card>
  );
}
