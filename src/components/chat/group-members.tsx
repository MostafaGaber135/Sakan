'use client';

import { useActionState, useState, useTransition } from 'react';
import { MoreHorizontal, ShieldCheck, ShieldOff, UserMinus, UserPlus } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import {
  addGroupMembersAction,
  removeGroupMemberAction,
  setGroupAdminAction,
} from '@/server/actions/chat-groups';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Menu, MenuButton } from '@/components/ui/menu';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useToast } from '@/components/ui/toast';
import type { ChatMemberOption } from './new-chat-buttons';

export type GroupMember = ChatMemberOption & { admin: boolean; you: boolean };

type GroupRef = { workspaceId: string; chatId: string };

const INITIAL_STATE: FormState = {};

function MemberActions({ member, group }: { member: GroupMember; group: GroupRef }) {
  const text = useDictionary().chat.group;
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

  return (
    <Menu
      align="end"
      trigger={(props) => (
        <Button
          {...props}
          size="sm"
          variant="ghost"
          icon={MoreHorizontal}
          iconOnly
          disabled={pending}
          aria-label={text.memberOptions(member.name)}
        />
      )}
    >
      <MenuButton
        icon={member.admin ? ShieldOff : ShieldCheck}
        onClick={() =>
          run(() => setGroupAdminAction(group.workspaceId, group.chatId, member.id, !member.admin))
        }
      >
        {member.admin ? text.dismissAdmin : text.makeAdmin}
      </MenuButton>
      <MenuButton
        icon={UserMinus}
        danger
        onClick={() =>
          run(() => removeGroupMemberAction(group.workspaceId, group.chatId, member.id))
        }
      >
        {text.remove}
      </MenuButton>
    </Menu>
  );
}

function AddMembersForm({ group, addable }: { group: GroupRef; addable: ChatMemberOption[] }) {
  const text = useDictionary().chat.group;
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    addGroupMembersAction.bind(null, group.workspaceId, group.chatId),
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.memberIds?.[0] ?? state.error;
  useActionSuccess(state, () => setOpen(false));

  if (!open) {
    return (
      <Button size="sm" icon={UserPlus} className="self-start" onClick={() => setOpen(true)}>
        {text.addMembers}
      </Button>
    );
  }
  if (addable.length === 0) {
    return <p className="text-sm text-text-2">{text.nobodyToAdd}</p>;
  }
  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-md border border-border p-2">
      <ul className="flex max-h-48 flex-col overflow-y-auto">
        {addable.map((person) => (
          <li key={person.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
              <input
                type="checkbox"
                name="memberIds"
                value={person.id}
                className="size-4 accent-accent"
              />
              <Avatar name={person.name} src={person.avatarUrl} size="sm" />
              <span className="truncate">{person.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <FieldError>
          <Message text={error} />
        </FieldError>
      )}
      <Button type="submit" size="sm" variant="primary" loading={pending}>
        {text.add}
      </Button>
    </form>
  );
}

type GroupMembersProps = {
  group: GroupRef;
  members: GroupMember[];
  addable: ChatMemberOption[];
  viewerIsAdmin: boolean;
};

export function GroupMembers({ group, members, addable, viewerIsAdmin }: GroupMembersProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.group;

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-text-2">
        {dictionary.chat.memberCount(members.length)}
      </h3>
      {viewerIsAdmin && <AddMembersForm group={group} addable={addable} />}
      <ul className="flex flex-col">
        {members.map((member) => (
          <li key={member.id} className="flex items-center gap-3 py-1.5">
            <Avatar name={member.name} src={member.avatarUrl} />
            <span className="min-w-0 flex-1 truncate">{member.you ? text.you : member.name}</span>
            {member.admin && (
              <span className="rounded-full bg-accent-subtle px-2 py-0.5 text-xs text-accent-text">
                {text.admin}
              </span>
            )}
            {viewerIsAdmin && !member.you && <MemberActions member={member} group={group} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
