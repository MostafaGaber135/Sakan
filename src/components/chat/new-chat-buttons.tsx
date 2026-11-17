'use client';

import { useActionState, useState, useTransition } from 'react';
import { MessageSquarePlus, Users } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { startDirectChatAction } from '@/server/actions/chat';
import { createGroupAction } from '@/server/actions/chat-groups';
import { GROUP_TITLE_MAX_LENGTH } from '@/lib/chat';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';

export type ChatMemberOption = { id: string; name: string; avatarUrl: string | null };

type Props = { workspaceId: string; members: ChatMemberOption[] };

const INITIAL_STATE: FormState = {};

function NewMessageDialog({
  workspaceId,
  members,
  open,
  onClose,
}: Props & { open: boolean; onClose: () => void }) {
  const text = useDictionary().chat.newMessage;
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  function start(memberId: string) {
    startTransition(async () => {
      const result = await startDirectChatAction(workspaceId, memberId);
      setError(result?.error);
    });
  }

  return (
    <Modal open={open} onClose={onClose} title={text.title} description={text.description}>
      {members.length === 0 ? (
        <p className="text-sm text-text-2">{text.nobody}</p>
      ) : (
        <ul className="flex max-h-80 flex-col overflow-y-auto">
          {members.map((member) => (
            <li key={member.id}>
              <button
                type="button"
                disabled={pending}
                onClick={() => start(member.id)}
                className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-start hover:bg-surface-2 disabled:opacity-60"
              >
                <Avatar name={member.name} src={member.avatarUrl} />
                <span className="truncate">{member.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <FieldError>
          <Message text={error} />
        </FieldError>
      )}
    </Modal>
  );
}

function NewGroupDialog({
  workspaceId,
  members,
  open,
  onClose,
}: Props & { open: boolean; onClose: () => void }) {
  const text = useDictionary().chat.newGroup;
  const [state, formAction, pending] = useActionState(
    createGroupAction.bind(null, workspaceId),
    INITIAL_STATE,
  );
  const membersError = state.fieldErrors?.memberIds?.[0] ?? state.error;

  return (
    <Modal open={open} onClose={onClose} title={text.title} description={text.description}>
      <form action={formAction} className="flex flex-col gap-4">
        <Field label={text.nameLabel} error={state.fieldErrors?.title?.[0]}>
          <Input
            name="title"
            maxLength={GROUP_TITLE_MAX_LENGTH}
            placeholder={text.namePlaceholder}
            required
          />
        </Field>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{text.membersLabel}</legend>
          <ul className="flex max-h-64 flex-col overflow-y-auto">
            {members.map((member) => (
              <li key={member.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2">
                  <input
                    type="checkbox"
                    name="memberIds"
                    value={member.id}
                    className="size-4 accent-accent"
                  />
                  <Avatar name={member.name} src={member.avatarUrl} size="sm" />
                  <span className="truncate">{member.name}</span>
                </label>
              </li>
            ))}
          </ul>
          {membersError && (
            <FieldError>
              <Message text={membersError} />
            </FieldError>
          )}
        </fieldset>
        <Button type="submit" variant="primary" loading={pending}>
          {text.create}
        </Button>
      </form>
    </Modal>
  );
}

type OpenDialog = 'message' | 'group' | null;

export function NewChatButtons({ workspaceId, members }: Props) {
  const text = useDictionary().chat;
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);

  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        variant="primary"
        icon={MessageSquarePlus}
        onClick={() => setOpen('message')}
      >
        {text.newMessage.open}
      </Button>
      {/* Icon only: the chat list is narrow, and with its label the row pushed the star out. */}
      <Button
        size="sm"
        iconOnly
        icon={Users}
        aria-label={text.newGroup.open}
        title={text.newGroup.open}
        onClick={() => setOpen('group')}
      />
      <NewMessageDialog
        workspaceId={workspaceId}
        members={members}
        open={open === 'message'}
        onClose={close}
      />
      <NewGroupDialog
        workspaceId={workspaceId}
        members={members}
        open={open === 'group'}
        onClose={close}
      />
    </div>
  );
}
