'use client';

import { Message } from '@/components/i18n/message';
import Link from 'next/link';
import { useActionState, useRef } from 'react';
import type { CalendarDay } from '@/lib/calendar';
import { toIsoDate } from '@/lib/calendar';
import type { FormState } from '@/lib/form-state';
import { addResidentAction } from '@/server/actions/resident';
import { Button } from '@/components/ui/button';
import { Checkbox, Radio } from '@/components/ui/choice';
import { DatePicker } from '@/components/ui/date-pickers';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';

type AddResidentFormProps = {
  workspaceId: string;
  unitId: string;
  unitNumber: string;
  members: { userId: string; name: string }[];
  representativeName: string | null;
  inviteHref: string;
  today: CalendarDay;
};

const INITIAL_STATE: FormState = {};

export function AddResidentForm({
  workspaceId,
  unitId,
  unitNumber,
  members,
  representativeName,
  inviteHref,
  today,
}: AddResidentFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const showToast = useToast();
  const [state, formAction, pending] = useActionState(
    addResidentAction.bind(null, workspaceId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: `Resident added to ${unitNumber}` });
    formRef.current?.reset();
  });

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <h3 className="text-h3">Add resident</h3>
      <input type="hidden" name="unitId" value={unitId} />
      <Field
        label="Member"
        error={state.fieldErrors?.userId?.[0]}
        helper={
          <>
            Only workspace members can be residents.{' '}
            <Link
              href={inviteHref}
              className="font-medium text-accent-text no-underline hover:underline"
            >
              Invite someone
            </Link>
          </>
        }
      >
        <Select name="userId" defaultValue="">
          <option value="" disabled>
            Choose a member
          </option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name}
            </option>
          ))}
        </Select>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">Type</legend>
        <div className="flex gap-6">
          <Radio name="type" value="OWNER" label="Owner" defaultChecked />
          <Radio name="type" value="TENANT" label="Tenant" />
        </div>
      </fieldset>
      <Field label="Moved in" error={state.fieldErrors?.movedIn?.[0]}>
        <DatePicker name="movedIn" today={today} defaultValue={toIsoDate(today)} />
      </Field>
      <Checkbox
        name="isRepresentative"
        value="true"
        label="Make representative"
        description={
          representativeName
            ? `Replaces ${representativeName} as the unit's voter.`
            : 'The representative casts the unit’s single vote in polls.'
        }
      />
      {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
      <div>
        <Button type="submit" loading={pending}>
          Add resident
        </Button>
      </div>
    </form>
  );
}
