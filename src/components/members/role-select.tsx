'use client';

import { useActionState, useEffect, useRef } from 'react';
import type { MemberRole } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { MEMBER_ROLES } from '@/lib/permissions';
import { ROLE_LABELS } from '@/lib/navigation';
import { updateMemberRoleAction } from '@/server/actions/member';
import { Select } from '@/components/ui/input';
import { useMembersFeedback } from './members-feedback';

type RoleSelectProps = {
  workspaceId: string;
  memberId: string;
  memberName: string;
  role: MemberRole;
};

const INITIAL_STATE: FormState = {};

// Saves as soon as a new role is picked; a refused change snaps back and is reported above the list.
export function RoleSelect({ workspaceId, memberId, memberName, role }: RoleSelectProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const { failure, report } = useMembersFeedback();
  const [state, formAction, pending] = useActionState(
    updateMemberRoleAction.bind(null, workspaceId),
    INITIAL_STATE,
  );

  useEffect(() => {
    if (state.error) {
      report({ memberId, message: state.error });
      if (selectRef.current) {
        selectRef.current.value = role;
      }
    }
  }, [state, memberId, role, report]);

  return (
    <form ref={formRef} action={formAction}>
      <input type="hidden" name="memberId" value={memberId} />
      <Select
        ref={selectRef}
        name="role"
        defaultValue={role}
        disabled={pending}
        invalid={failure?.memberId === memberId}
        aria-label={`Role of ${memberName}`}
        onChange={() => formRef.current?.requestSubmit()}
        className="w-[168px]"
      >
        {MEMBER_ROLES.map((option) => (
          <option key={option} value={option}>
            {ROLE_LABELS[option]}
          </option>
        ))}
      </Select>
    </form>
  );
}
