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
import { useDictionary } from '@/components/i18n/locale-provider';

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
  const dictionary = useDictionary();
  const text = dictionary.units.addResident;
  const [state, formAction, pending] = useActionState(
    addResidentAction.bind(null, workspaceId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.added(unitNumber) });
    formRef.current?.reset();
  });

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <h3 className="text-h3">{text.title}</h3>
      <input type="hidden" name="unitId" value={unitId} />
      <Field
        label={text.member}
        error={state.fieldErrors?.userId?.[0]}
        helper={
          <>
            {text.onlyMembers}{' '}
            <Link
              href={inviteHref}
              className="font-medium text-accent-text no-underline hover:underline"
            >
              {text.inviteSomeone}
            </Link>
          </>
        }
      >
        <Select name="userId" defaultValue="">
          <option value="" disabled>
            {text.chooseMember}
          </option>
          {members.map((member) => (
            <option key={member.userId} value={member.userId}>
              {member.name}
            </option>
          ))}
        </Select>
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">{text.type}</legend>
        <div className="flex gap-6">
          <Radio
            name="type"
            value="OWNER"
            label={dictionary.labels.residentTypes.OWNER}
            defaultChecked
          />
          <Radio name="type" value="TENANT" label={dictionary.labels.residentTypes.TENANT} />
        </div>
      </fieldset>
      <Field label={text.movedIn} error={state.fieldErrors?.movedIn?.[0]}>
        <DatePicker name="movedIn" today={today} defaultValue={toIsoDate(today)} />
      </Field>
      <Checkbox
        name="isRepresentative"
        value="true"
        label={text.makeRepresentative}
        description={representativeName ? text.replaces(representativeName) : text.singleVote}
      />
      {state.error && (
        <p className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <div>
        <Button type="submit" loading={pending}>
          {text.submit}
        </Button>
      </div>
    </form>
  );
}
