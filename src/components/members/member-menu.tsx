'use client';

import { useActionState, useState } from 'react';
import { Activity, MoreHorizontal, Trash2, Wrench } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { removeMemberAction } from '@/server/actions/member';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Menu, MenuButton, MenuLink, MenuSeparator } from '@/components/ui/menu';

type MemberMenuProps = {
  workspaceId: string;
  workspaceName: string;
  memberId: string;
  memberName: string;
  assignedRequestsHref?: string;
  activityHref: string;
};

const INITIAL_STATE: FormState = {};

export function MemberMenu({
  workspaceId,
  workspaceName,
  memberId,
  memberName,
  assignedRequestsHref,
  activityHref,
}: MemberMenuProps) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(
    removeMemberAction.bind(null, workspaceId),
    INITIAL_STATE,
  );

  return (
    <>
      <Menu
        align="end"
        trigger={(triggerProps) => (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={MoreHorizontal}
            aria-label={`Actions for ${memberName}`}
            {...triggerProps}
          />
        )}
      >
        {assignedRequestsHref && (
          <MenuLink href={assignedRequestsHref} icon={Wrench}>
            Assigned requests
          </MenuLink>
        )}
        <MenuLink href={activityHref} icon={Activity}>
          View activity
        </MenuLink>
        <MenuSeparator />
        <MenuButton icon={Trash2} danger onClick={() => setConfirming(true)}>
          Remove from workspace
        </MenuButton>
      </Menu>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Remove ${memberName}?`}
        body={`They'll lose access to ${workspaceName} right away. Their payments, comments and history stay.`}
        confirmLabel="Remove member"
        pending={pending}
        error={state.error}
        formAction={(formData) => {
          formData.set('memberId', memberId);
          formAction(formData);
        }}
      />
    </>
  );
}
