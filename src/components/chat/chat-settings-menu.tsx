'use client';

import { useTransition } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  EllipsisVertical,
  Pin,
  PinOff,
} from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import type { MuteOption } from '@/lib/chat-preferences';
import { archiveChatAction, muteChatAction, pinChatAction } from '@/server/actions/chat-settings';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Menu, MenuButton, MenuLabel, MenuSeparator } from '@/components/ui/menu';
import { useToast } from '@/components/ui/toast';

type ChatSettingsMenuProps = {
  workspaceId: string;
  chatId: string;
  muted: boolean;
  pinned: boolean;
  archived: boolean;
};

/** Mute, pin and archive for one chat, as this person sees it. */
export function ChatSettingsMenu({
  workspaceId,
  chatId,
  muted,
  pinned,
  archived,
}: ChatSettingsMenuProps) {
  const text = useDictionary().chat.settings;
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

  const mute = (option: MuteOption | null) =>
    run(() => muteChatAction(workspaceId, chatId, option));

  return (
    <Menu
      align="end"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          disabled={pending}
          aria-label={text.menu}
          title={text.menu}
          className="grid size-9 place-items-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text disabled:opacity-50"
        >
          <EllipsisVertical size={18} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    >
      {muted ? (
        <MenuButton icon={Bell} onClick={() => mute(null)}>
          {text.unmute}
        </MenuButton>
      ) : (
        <>
          <MenuLabel>{text.mute}</MenuLabel>
          <MenuButton icon={BellOff} onClick={() => mute('8h')}>
            {text.mute8h}
          </MenuButton>
          <MenuButton icon={BellOff} onClick={() => mute('1w')}>
            {text.mute1w}
          </MenuButton>
          <MenuButton icon={BellOff} onClick={() => mute('always')}>
            {text.muteAlways}
          </MenuButton>
        </>
      )}
      <MenuSeparator />
      <MenuButton
        icon={pinned ? PinOff : Pin}
        onClick={() => run(() => pinChatAction(workspaceId, chatId, !pinned))}
      >
        {pinned ? text.unpin : text.pin}
      </MenuButton>
      <MenuButton
        icon={archived ? ArchiveRestore : Archive}
        onClick={() => run(() => archiveChatAction(workspaceId, chatId, !archived))}
      >
        {archived ? text.unarchive : text.archive}
      </MenuButton>
    </Menu>
  );
}
