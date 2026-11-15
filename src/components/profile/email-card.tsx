'use client';

import { useActionState, useState } from 'react';
import { Check, Mail } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { changeEmailAction, confirmEmailChangeAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { changeEmailSchema, confirmEmailChangeSchema } from '@/lib/validators/profile';
import { Pill } from '@/components/ui/pill';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { CodeInput } from '@/components/auth/code-input';

const INITIAL_STATE: FormState = {};

function NewEmailForm({ onSent }: { onSent: (newEmail: string) => void }) {
  const [draft, setDraft] = useState('');
  const [state, formAction, pending] = useActionState(changeEmailAction, INITIAL_STATE);
  const { formProps, errorFor } = useFormValidation(changeEmailSchema);
  const text = useDictionary().profile.email;

  useActionSuccess(state, () => onSent(draft.trim().toLowerCase()));

  return (
    <form action={formAction} {...formProps} className="flex flex-wrap items-start gap-2">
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
  );
}

type ConfirmCodeFormProps = {
  newEmail: string;
  onDone: (state: FormState) => void;
  onCancel: () => void;
};

function ConfirmCodeForm({ newEmail, onDone, onCancel }: ConfirmCodeFormProps) {
  const [state, formAction, pending] = useActionState(confirmEmailChangeAction, INITIAL_STATE);
  const { formProps, errorFor, formError } = useFormValidation(confirmEmailChangeSchema);
  const text = useDictionary().profile.email;

  useActionSuccess(state, onDone);

  return (
    <form action={formAction} {...formProps} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="newEmail" value={newEmail} />
      <Field
        label={text.code}
        error={errorFor('code', state.fieldErrors) ?? formError(state.error)}
        className="max-w-60 flex-[1_1_200px]"
      >
        <CodeInput required autoFocus />
      </Field>
      <Button type="submit" variant="primary" loading={pending} className="sm:mt-6">
        {text.confirm}
      </Button>
      <Button type="button" variant="ghost" onClick={onCancel} className="sm:mt-6">
        {text.useAnother}
      </Button>
    </form>
  );
}

export function EmailCard({ email, confirmed }: { email: string; confirmed: boolean }) {
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const text = useDictionary().profile.email;

  function startChange(newEmail: string) {
    setNotice(null);
    setPendingEmail(newEmail);
  }

  function finishChange(state: FormState) {
    setPendingEmail(null);
    setNotice(state.message ?? null);
  }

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
        {notice && <Alert tone="success" icon={Check} title={<Message text={notice} />} />}
        {pendingEmail ? (
          <>
            <Alert
              tone="info"
              icon={Mail}
              title={text.checkInbox(pendingEmail)}
              body={text.untilConfirmed(email)}
            />
            <ConfirmCodeForm
              newEmail={pendingEmail}
              onDone={finishChange}
              onCancel={() => setPendingEmail(null)}
            />
          </>
        ) : (
          <NewEmailForm onSent={startChange} />
        )}
      </div>
    </Card>
  );
}
