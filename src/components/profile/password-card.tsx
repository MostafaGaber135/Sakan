'use client';

import { useActionState, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth-policy';
import { pluralize } from '@/lib/text';
import { changePasswordAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

const INITIAL_STATE: FormState = {};
const MISMATCH = "Passwords don't match.";

type PasswordCardProps = { changedOn: string | null; otherDevices: number };

export function PasswordCard({ changedOn, otherDevices }: PasswordCardProps) {
  const showToast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, formAction, pending] = useActionState(changePasswordAction, INITIAL_STATE);
  const errors = state.fieldErrors ?? {};
  const mismatch = repeat !== '' && next !== repeat;

  useActionSuccess(state, (result) => {
    showToast({ tone: 'success', title: 'Password changed', body: result.message });
    formRef.current?.reset();
    setNext('');
    setRepeat('');
  });

  return (
    <Card id="password" aria-labelledby="password-heading" className="scroll-mt-20">
      <CardHeader
        title={<span id="password-heading">Password</span>}
        aside={changedOn && `Last changed ${changedOn}`}
      />
      <form ref={formRef} action={formAction} className="flex max-w-115 flex-col gap-4 p-5">
        <Field label="Current password" error={errors.currentPassword?.[0] ?? state.error}>
          <Input name="currentPassword" type="password" autoComplete="current-password" required />
        </Field>
        <Field
          label="New password"
          helper={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          error={errors.newPassword?.[0]}
        >
          <Input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            value={next}
            onChange={(event) => setNext(event.target.value)}
            required
          />
        </Field>
        <Field
          label="Repeat new password"
          error={mismatch ? MISMATCH : errors.confirmPassword?.[0]}
        >
          <Input
            name="confirmPassword"
            type="password"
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
            title={`Changing your password signs you out on your other ${pluralize(otherDevices, 'device')}.`}
            body="This device stays signed in."
          />
        )}
        <Button
          type="submit"
          variant="primary"
          loading={pending}
          disabled={mismatch}
          className="self-start"
        >
          Change password
        </Button>
      </form>
    </Card>
  );
}
