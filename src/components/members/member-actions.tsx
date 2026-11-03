'use client';

import { useActionState } from 'react';
import type { MemberRole } from '@/generated/prisma/client';
import type { FormState } from '@/lib/form-state';
import { removeMemberAction, updateMemberRoleAction } from '@/server/actions/member';

const initialState: FormState = {};

type MemberActionsProps = {
  workspaceId: string;
  memberId: string;
  role: MemberRole;
};

export function MemberActions({ workspaceId, memberId, role }: MemberActionsProps) {
  const [roleState, roleAction, rolePending] = useActionState(
    updateMemberRoleAction.bind(null, workspaceId),
    initialState,
  );
  const [removeState, removeAction, removePending] = useActionState(
    removeMemberAction.bind(null, workspaceId),
    initialState,
  );

  const error = roleState.error ?? removeState.error;

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <form action={roleAction} className="flex gap-2">
          <input type="hidden" name="memberId" value={memberId} />
          <select name="role" defaultValue={role} className="rounded border bg-black p-1 text-sm">
            <option value="RESIDENT">Resident</option>
            <option value="STAFF">Staff</option>
            <option value="TREASURER">Treasurer</option>
            <option value="ADMIN">Admin</option>
          </select>
          <button
            type="submit"
            disabled={rolePending}
            className="text-sm underline disabled:opacity-50"
          >
            Save
          </button>
        </form>

        <form action={removeAction}>
          <input type="hidden" name="memberId" value={memberId} />
          <button
            type="submit"
            disabled={removePending}
            className="text-sm text-red-500 underline disabled:opacity-50"
          >
            Remove
          </button>
        </form>
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
