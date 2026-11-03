'use client';

import { useActionState, useState, useTransition } from 'react';
import { Pencil, Pin, PinOff, Trash2 } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { deleteAnnouncementAction, setPinnedAction } from '@/server/actions/announcement';
import { Button, ButtonLink } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useHrefWith } from '@/components/ui/use-href-with';
import { DIALOG_PARAM } from '@/components/ui/use-url-dialog';
import { ANNOUNCEMENT_PARAM, EDIT_ANNOUNCEMENT_DIALOG } from './edit-announcement-dialog';

type AnnouncementActionsProps = {
  workspaceId: string;
  announcementId: string;
  title: string;
  pinned: boolean;
};

const INITIAL_STATE: FormState = {};

function PinButton({
  workspaceId,
  announcementId,
  pinned,
}: Omit<AnnouncementActionsProps, 'title'>) {
  const showToast = useToast();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setPinnedAction(workspaceId, announcementId, !pinned);
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
      }
    });
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      icon={pinned ? PinOff : Pin}
      loading={pending}
      onClick={toggle}
    >
      {pinned ? 'Unpin' : 'Pin'}
    </Button>
  );
}

function DeleteButton({
  workspaceId,
  announcementId,
  title,
}: Omit<AnnouncementActionsProps, 'pinned'>) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    () => deleteAnnouncementAction(workspaceId, announcementId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    setOpen(false);
    showToast({ tone: 'success', title: 'Announcement deleted' });
  });

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={Trash2}
        aria-label={`Delete ${title}`}
        onClick={() => setOpen(true)}
      />
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Delete “${title}”?`}
        body="It disappears for everyone. Emails already sent can't be recalled."
        confirmLabel="Delete announcement"
        pending={pending}
        error={state.error}
        formAction={formAction}
      />
    </>
  );
}

export function AnnouncementActions(props: AnnouncementActionsProps) {
  const hrefWith = useHrefWith();

  return (
    <div className="flex shrink-0 items-center gap-1">
      <PinButton
        workspaceId={props.workspaceId}
        announcementId={props.announcementId}
        pinned={props.pinned}
      />
      <ButtonLink
        href={hrefWith({
          [DIALOG_PARAM]: EDIT_ANNOUNCEMENT_DIALOG,
          [ANNOUNCEMENT_PARAM]: props.announcementId,
        })}
        scroll={false}
        variant="ghost"
        size="sm"
        iconOnly
        icon={Pencil}
        aria-label={`Edit ${props.title}`}
      />
      <DeleteButton
        workspaceId={props.workspaceId}
        announcementId={props.announcementId}
        title={props.title}
      />
    </div>
  );
}
