'use client';

import { useActionState, useState } from 'react';
import { Activity, MoreHorizontal, Trash2, Wrench } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { removeMemberAction } from '@/server/actions/member';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Menu, MenuButton, MenuLink, MenuSeparator } from '@/components/ui/menu';
import { useDictionary } from '@/components/i18n/locale-provider';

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
  const text = useDictionary().members.menu;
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
            aria-label={text.actionsFor(memberName)}
            {...triggerProps}
          />
        )}
      >
        {assignedRequestsHref && (
          <MenuLink href={assignedRequestsHref} icon={Wrench}>
            {text.assignedRequests}
          </MenuLink>
        )}
        <MenuLink href={activityHref} icon={Activity}>
          {text.viewActivity}
        </MenuLink>
        <MenuSeparator />
        <MenuButton icon={Trash2} danger onClick={() => setConfirming(true)}>
          {text.remove}
        </MenuButton>
      </Menu>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={text.confirmTitle(memberName)}
        body={text.confirmBody(workspaceName)}
        confirmLabel={text.confirmLabel}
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
