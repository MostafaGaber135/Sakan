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
import { ANNOUNCEMENT_PARAM, DIALOG_PARAM, EDIT_ANNOUNCEMENT_DIALOG } from '@/lib/dialogs';
import { useDictionary } from '@/components/i18n/locale-provider';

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
  const text = useDictionary().community.announcements;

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
      {pinned ? text.unpin : text.pin}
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
  const text = useDictionary().community.announcements;
  const [state, formAction, pending] = useActionState(
    () => deleteAnnouncementAction(workspaceId, announcementId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    setOpen(false);
    showToast({ tone: 'success', title: text.deleted });
  });

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        iconOnly
        icon={Trash2}
        aria-label={text.delete(title)}
        onClick={() => setOpen(true)}
      />
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={text.deleteTitle(title)}
        body={text.deleteBody}
        confirmLabel={text.deleteConfirm}
        pending={pending}
        error={state.error}
        formAction={formAction}
      />
    </>
  );
}

export function AnnouncementActions(props: AnnouncementActionsProps) {
  const hrefWith = useHrefWith();
  const text = useDictionary().community.announcements;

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
        aria-label={text.edit(props.title)}
      />
      <DeleteButton
        workspaceId={props.workspaceId}
        announcementId={props.announcementId}
        title={props.title}
      />
    </div>
  );
}
