'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useRef, useState } from 'react';
import type { MemberRole } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { INVITATION_TTL_DAYS } from '@/lib/invitations';
import { MEMBER_ROLES } from '@/lib/permissions';
import { ROLE_LABELS } from '@/lib/navigation';
import { pluralize } from '@/lib/text';
import { createInvitationAction } from '@/server/actions/invitation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { INVITE_DIALOG } from '@/lib/dialogs';
import { useFormValidation } from '@/components/ui/use-form-validation';
import { createInvitationSchema } from '@/lib/validators/invitation';

const ROLE_HELP: Record<MemberRole, string> = {
  ADMIN: 'Admins manage everything, including members and the activity log.',
  TREASURER: 'Treasurers manage fees, payments and expenses.',
  STAFF: 'Staff see and work on maintenance requests.',
  RESIDENT: 'Residents see their units, balance and statement.',
};

const INITIAL_STATE: FormState = {};

export function InviteMemberDialog({ workspaceId }: { workspaceId: string }) {
  const { open, close } = useUrlDialog(INVITE_DIALOG);
  const [role, setRole] = useState<MemberRole>('RESIDENT');
  const showToast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const { formProps, errorFor } = useFormValidation(createInvitationSchema);
  const [state, formAction, pending] = useActionState(
    createInvitationAction.bind(null, workspaceId),
    INITIAL_STATE,
  );

  useActionSuccess(state, (result) => {
    showToast({ tone: 'success', title: 'Invitation sent', body: result.message });
    formRef.current?.reset();
    close();
  });

  return (
    <Modal
      open={open}
      onClose={close}
      title="Invite member"
      description={`They'll get an email with a link that expires in ${pluralize(INVITATION_TTL_DAYS, 'day')}.`}
    >
      <form ref={formRef} action={formAction} {...formProps} className="flex flex-col gap-4">
        <Field label="Email" error={errorFor('email', state.fieldErrors)}>
          <Input
            name="email"
            type="email"
            autoComplete="off"
            placeholder="name@example.com"
            required
          />
        </Field>
        <Field label="Role" helper={ROLE_HELP[role]}>
          <Select
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value as MemberRole)}
          >
            {MEMBER_ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </Select>
        </Field>
        {state.error && <p className="text-sm text-danger-text"><Message text={state.error} /></p>}
        <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={pending}>
            Send invitation
          </Button>
        </div>
      </form>
    </Modal>
  );
}
