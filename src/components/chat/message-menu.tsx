'use client';

import { ChevronDown, Forward, Info, Pencil, Reply, Star, StarOff, Trash2 } from 'lucide-react';
import { REACTION_EMOJIS } from '@/lib/reactions';
import { cx } from '@/lib/class-names';
import { myReaction, threadPermissions, type ThreadMessage } from '@/lib/chat-thread';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Menu, MenuButton, MenuSeparator } from '@/components/ui/menu';

export type MessageHandlers = {
  onReply: (message: ThreadMessage) => void;
  onEdit: (message: ThreadMessage) => void;
  onDelete: (message: ThreadMessage) => void;
  onForward: (message: ThreadMessage) => void;
  onReact: (message: ThreadMessage, emoji: string | null) => void;
  onToggleStar: (message: ThreadMessage) => void;
  /** Only where "read by" makes sense: own messages in groups and the building chat. */
  onInfo?: (message: ThreadMessage) => void;
};

type MessageMenuProps = {
  message: ThreadMessage;
  handlers: MessageHandlers;
  /** Opens upwards near the bottom of the thread, so it is not cut off. */
  openUp: boolean;
};

function QuickReactions({ message, handlers }: Omit<MessageMenuProps, 'openUp'>) {
  const text = useDictionary().chat.message;
  const current = myReaction(message.reactions);
  return (
    <div role="group" aria-label={text.react} className="flex justify-between gap-0.5 px-1 py-1">
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          role="menuitemradio"
          aria-checked={current === emoji}
          onClick={() => handlers.onReact(message, current === emoji ? null : emoji)}
          className={cx(
            'grid size-8 place-items-center rounded-full text-lg hover:bg-surface-2',
            current === emoji && 'bg-accent-subtle',
          )}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export function MessageMenu({ message, handlers, openUp }: MessageMenuProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.message;
  const can = threadPermissions(message, new Date());

  return (
    <Menu
      align={message.mine ? 'end' : 'start'}
      className={cx(openUp && 'top-auto bottom-[calc(100%+6px)]')}
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={text.options}
          title={text.options}
          className="grid size-7 place-items-center rounded-full text-text-3 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-surface-2 hover:text-text aria-expanded:opacity-100 [@media(hover:none)]:opacity-100"
        >
          <ChevronDown size={16} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    >
      {can.canReact && (
        <>
          <QuickReactions message={message} handlers={handlers} />
          <MenuSeparator />
        </>
      )}
      {can.canReply && (
        <MenuButton icon={Reply} flip onClick={() => handlers.onReply(message)}>
          {text.reply}
        </MenuButton>
      )}
      {can.canForward && (
        <MenuButton icon={Forward} flip onClick={() => handlers.onForward(message)}>
          {text.forward}
        </MenuButton>
      )}
      {can.canStar && (
        <MenuButton
          icon={message.starred ? StarOff : Star}
          onClick={() => handlers.onToggleStar(message)}
        >
          {message.starred ? text.unstar : text.star}
        </MenuButton>
      )}
      {handlers.onInfo && message.mine && !message.deleted && (
        <MenuButton icon={Info} onClick={() => handlers.onInfo?.(message)}>
          {dictionary.chat.messageInfo.action}
        </MenuButton>
      )}
      {can.canEdit && (
        <MenuButton icon={Pencil} onClick={() => handlers.onEdit(message)}>
          {text.edit}
        </MenuButton>
      )}
      <MenuButton icon={Trash2} danger onClick={() => handlers.onDelete(message)}>
        {text.delete}
      </MenuButton>
    </Menu>
  );
}
