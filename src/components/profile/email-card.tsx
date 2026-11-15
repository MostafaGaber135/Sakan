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
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

export function EmailCard({ email, confirmed }: { email: string; confirmed: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [state, formAction, pending] = useActionState(changeEmailAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(changeEmailSchema);
  const text = useDictionary().profile.email;

  useActionSuccess(state, () => {
    setPendingEmail(draft.trim().toLowerCase());
    setDraft('');
  });

  return (
    <Card id="email" aria-labelledby="email-heading" className="scroll-mt-20">
      <CardHeader title={<span id="email-heading">{text.title}</span>} />
      <div className="flex flex-col gap-5 p-5">
        <p className="flex flex-wrap items-center gap-3">
          <span className="latin-digits font-medium">{email}</span>
          {confirmed ? (
            <Pill tone="success" icon={Check}>
              {text.confirmed}
            </Pill>
          ) : (
            <Pill tone="warning">{text.unconfirmed}</Pill>
          )}
          <span className="text-xs text-text-3">{text.signInWith}</span>
        </p>
        {pendingEmail && (
          <Alert
            tone="info"
            icon={Mail}
            title={text.checkInbox(pendingEmail)}
            body={text.untilConfirmed(email)}
          />
        )}
        <form
          ref={formRef}
          action={formAction}
          {...formProps}
          className="flex flex-wrap items-start gap-2"
        >
          <Field
            label={text.newEmail}
            helper={text.newEmailHelper}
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
            {text.submit}
          </Button>
        </form>
      </div>
    </Card>
  );
}
