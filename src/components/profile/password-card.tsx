'use client';

import { useActionState, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { changePasswordSchema } from '@/lib/validators/profile';
import { changePasswordAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { StrengthMeter } from '@/components/auth/strength-meter';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

type PasswordCardProps = { changedOn: string | null; otherDevices: number };

export function PasswordCard({ changedOn, otherDevices }: PasswordCardProps) {
  const showToast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, formAction, pending] = useActionState(changePasswordAction, INITIAL_STATE);
  const { formProps, errorFor, reset } = useFormValidation(changePasswordSchema);
  const errors = state.fieldErrors;
  const text = useDictionary().profile.password;

  useActionSuccess(state, (result) => {
    showToast({ tone: 'success', title: text.changed, body: result.message });
    formRef.current?.reset();
    setCurrent('');
    setNext('');
    setRepeat('');
    reset();
  });

  return (
    <Card id="password" aria-labelledby="password-heading" className="scroll-mt-20">
      <CardHeader
        title={<span id="password-heading">{text.title}</span>}
        aside={changedOn && text.lastChanged(changedOn)}
      />
      <form
        ref={formRef}
        action={formAction}
        {...formProps}
        className="flex max-w-115 flex-col gap-4 p-5"
      >
        <Field label={text.current} error={errorFor('currentPassword', errors) ?? state.error}>
          <PasswordInput
            name="currentPassword"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            required
          />
        </Field>
        <div className="flex flex-col gap-2">
          <Field label={text.new} error={errorFor('newPassword', errors)}>
            <PasswordInput
              name="newPassword"
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
              required
            />
          </Field>
          <StrengthMeter password={next} />
        </div>
        <Field label={text.repeat} error={errorFor('confirmPassword', errors)}>
          <PasswordInput
            name="confirmPassword"
            autoComplete="new-password"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
            required
          />
        </Field>
        {otherDevices > 0 && (
          <Alert
            tone="neutral"
            icon={Info}
            title={text.othersSignedOut(otherDevices)}
            body={text.thisDeviceStays}
          />
        )}
        <Button type="submit" variant="primary" loading={pending} className="self-start">
          {text.submit}
        </Button>
      </form>
    </Card>
  );
}
