'use client';

import { Message } from '@/components/i18n/message';
import { useActionState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { FormState } from '@/lib/form-state';
import { updateAnnouncementAction } from '@/server/actions/announcement';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useUrlDialog } from '@/components/ui/use-url-dialog';
import { ANNOUNCEMENT_PARAM, EDIT_ANNOUNCEMENT_DIALOG } from '@/lib/dialogs';
import { useDictionary } from '@/components/i18n/locale-provider';

const LINKED_PARAMS = [ANNOUNCEMENT_PARAM];
const INITIAL_STATE: FormState = {};

type Draft = { title: string; body: string };

type EditFormProps = {
  workspaceId: string;
  announcementId: string;
  draft: Draft;
  onDone: () => void;
};

function EditForm({ workspaceId, announcementId, draft, onDone }: EditFormProps) {
  const showToast = useToast();
  const dictionary = useDictionary();
  const text = dictionary.community.announcements;
  const [state, formAction, pending] = useActionState(
    updateAnnouncementAction.bind(null, workspaceId, announcementId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    showToast({ tone: 'success', title: text.saved });
    onDone();
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label={text.titleLabel} error={state.fieldErrors?.title?.[0]}>
        <Input name="title" defaultValue={draft.title} maxLength={120} required />
      </Field>
      <Field label={text.message} helper={text.messageHelper} error={state.fieldErrors?.body?.[0]}>
        <Textarea
          name="body"
          defaultValue={draft.body}
          maxLength={5000}
          className="min-h-36"
          required
        />
      </Field>
      {state.error && (
        <p className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
        <Button variant="ghost" onClick={onDone}>
          {dictionary.common.cancel}
        </Button>
        <Button type="submit" variant="primary" loading={pending}>
          {dictionary.common.saveChanges}
        </Button>
      </div>
    </form>
  );
}

type EditAnnouncementDialogProps = {
  workspaceId: string;
  drafts: Record<string, Draft>;
};

export function EditAnnouncementDialog({ workspaceId, drafts }: EditAnnouncementDialogProps) {
  const { open, close } = useUrlDialog(EDIT_ANNOUNCEMENT_DIALOG, LINKED_PARAMS);
  const announcementId = useSearchParams().get(ANNOUNCEMENT_PARAM) ?? '';
  const draft = drafts[announcementId];
  const showing = open && Boolean(draft);
  const text = useDictionary().community.announcements;

  return (
    <Modal open={showing} onClose={close} title={text.editTitle} description={text.editBody}>
      {showing && (
        <EditForm
          key={announcementId}
          workspaceId={workspaceId}
          announcementId={announcementId}
          draft={draft}
          onDone={close}
        />
      )}
    </Modal>
  );
}
