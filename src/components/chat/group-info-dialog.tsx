'use client';

import { useActionState, useRef, useState, useTransition, type ReactNode } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { GROUP_PHOTO_FIELD, GROUP_TITLE_MAX_LENGTH } from '@/lib/chat';
import { GROUP_DESCRIPTION_MAX_LENGTH } from '@/lib/chat-messages';
import { cropToSquare } from '@/lib/square-image';
import {
  removeGroupPhotoAction,
  updateGroupInfoAction,
  uploadGroupPhotoAction,
} from '@/server/actions/chat-groups';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { ChatAvatar } from './chat-avatar';
import { GroupMembers, type GroupMember } from './group-members';
import { LeaveGroupButton } from './leave-group-button';
import type { ChatMemberOption } from './new-chat-buttons';

type GroupInfo = { title: string; description: string | null; photoUrl: string | null };

type GroupRef = { workspaceId: string; chatId: string };

const INITIAL_STATE: FormState = {};

function GroupPhoto({
  group,
  info,
  canEdit,
}: {
  group: GroupRef;
  info: GroupInfo;
  canEdit: boolean;
}) {
  const text = useDictionary().chat.group;
  const inputRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<FormState>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
      }
    });
  }

  function upload(file: File | undefined) {
    if (!file) {
      return;
    }
    run(async () => {
      const formData = new FormData();
      formData.append(GROUP_PHOTO_FIELD, await cropToSquare(file));
      return uploadGroupPhotoAction(group.workspaceId, group.chatId, INITIAL_STATE, formData);
    });
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <ChatAvatar look={{ kind: 'group', name: info.title, src: info.photoUrl }} size="xl" />
      {canEdit && (
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => upload(event.target.files?.[0])}
          />
          <Button
            size="sm"
            icon={Camera}
            loading={pending}
            onClick={() => inputRef.current?.click()}
          >
            {text.changePhoto}
          </Button>
          {info.photoUrl && (
            <Button
              size="sm"
              variant="ghost"
              icon={Trash2}
              disabled={pending}
              onClick={() => run(() => removeGroupPhotoAction(group.workspaceId, group.chatId))}
            >
              {text.removePhoto}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function GroupDetailsForm({ group, info }: { group: GroupRef; info: GroupInfo }) {
  const text = useDictionary().chat.group;
  const [state, formAction, pending] = useActionState(
    updateGroupInfoAction.bind(null, group.workspaceId, group.chatId),
    INITIAL_STATE,
  );
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field label={text.nameLabel} error={state.fieldErrors?.title?.[0]}>
        <Input name="title" defaultValue={info.title} maxLength={GROUP_TITLE_MAX_LENGTH} required />
      </Field>
      <Field label={text.descriptionLabel} error={state.fieldErrors?.description?.[0]}>
        <Textarea
          name="description"
          dir="auto"
          defaultValue={info.description ?? ''}
          maxLength={GROUP_DESCRIPTION_MAX_LENGTH}
          placeholder={text.descriptionPlaceholder}
          className="min-h-20"
        />
      </Field>
      {state.error && (
        <p className="text-sm text-danger-text">
          <Message text={state.error} />
        </p>
      )}
      {state.message && (
        <p className="text-sm text-text-2">
          <Message text={state.message} />
        </p>
      )}
      <Button type="submit" size="sm" variant="primary" loading={pending} className="self-start">
        {text.save}
      </Button>
    </form>
  );
}

type GroupInfoDialogProps = GroupRef & {
  info: GroupInfo;
  members: GroupMember[];
  addable: ChatMemberOption[];
  viewerIsAdmin: boolean;
  /** What opens the dialog: the chat's header. */
  children: ReactNode;
};

export function GroupInfoDialog({
  workspaceId,
  chatId,
  info,
  members,
  addable,
  viewerIsAdmin,
  children,
}: GroupInfoDialogProps) {
  const text = useDictionary().chat.group;
  const [open, setOpen] = useState(false);
  const group = { workspaceId, chatId };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={text.openInfo(info.title)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-start hover:bg-surface-2"
      >
        {children}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={text.info} size="lg">
        <div className="flex flex-col gap-6">
          <GroupPhoto group={group} info={info} canEdit={viewerIsAdmin} />
          {viewerIsAdmin ? (
            <GroupDetailsForm group={group} info={info} />
          ) : (
            info.description && (
              <p dir="auto" className="text-sm whitespace-pre-wrap text-text-2">
                {info.description}
              </p>
            )
          )}
          <GroupMembers
            group={group}
            members={members}
            addable={addable}
            viewerIsAdmin={viewerIsAdmin}
          />
          <LeaveGroupButton workspaceId={workspaceId} chatId={chatId} />
        </div>
      </Modal>
    </>
  );
}
