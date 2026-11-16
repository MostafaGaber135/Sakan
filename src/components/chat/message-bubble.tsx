'use client';

import { useState } from 'react';
import { Ban, Check, CheckCheck, Forward, Star } from 'lucide-react';
import type { ReceiptStatus } from '@/lib/chat-receipts';
import { cx } from '@/lib/class-names';
import {
  messageElementId,
  myReaction,
  type ThreadMessage,
  type ThreadQuote,
} from '@/lib/chat-thread';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { LocationMap } from './location-map';
import { LocationViewer } from './location-viewer';
import { MessageMedia } from './message-media';
import { MessageMenu, type MessageHandlers } from './message-menu';

/** Scrolls to a message already on the page and flashes it, as when tapping a quote. */
export function revealMessage(messageId: string) {
  const element = document.getElementById(messageElementId(messageId));
  if (!element) {
    return false;
  }
  element.scrollIntoView({ block: 'center', behavior: 'smooth' });
  element.dataset.flash = 'true';
  window.setTimeout(() => delete element.dataset.flash, 1500);
  return true;
}

function Quote({ quote, mine }: { quote: ThreadQuote; mine: boolean }) {
  const text = useDictionary().chat.message;
  return (
    <button
      type="button"
      onClick={() => revealMessage(quote.id)}
      title={text.jumpToQuote}
      className={cx(
        'mb-1.5 block w-full rounded-lg border-s-4 px-2 py-1 text-start text-sm',
        mine
          ? 'border-on-accent/60 bg-on-accent/15'
          : 'border-accent bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]',
      )}
    >
      <span className="block font-semibold">{quote.authorName}</span>
      <span dir="auto" className={cx('line-clamp-2 opacity-90', quote.deleted && 'italic')}>
        {quote.text}
      </span>
    </button>
  );
}

function Reactions({
  message,
  onReact,
}: {
  message: ThreadMessage;
  onReact: MessageHandlers['onReact'];
}) {
  const text = useDictionary().chat.message;
  const current = myReaction(message.reactions);
  return (
    <ul className={cx('-mt-1.5 flex gap-1 px-2', message.mine ? 'justify-end' : 'justify-start')}>
      {message.reactions.map((reaction) => {
        const label = text.reaction(reaction.emoji, reaction.names.join(', '));
        return (
          <li key={reaction.emoji}>
            <button
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={reaction.mine}
              onClick={() => onReact(message, current === reaction.emoji ? null : reaction.emoji)}
              className={cx(
                'flex h-6 items-center gap-1 rounded-full border bg-surface px-1.5 text-xs tabular-nums shadow-1',
                reaction.mine ? 'border-accent' : 'border-border',
              )}
            >
              <span aria-hidden className="text-sm">
                {reaction.emoji}
              </span>
              {reaction.count > 1 && <span aria-hidden>{reaction.count}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Body({ message }: { message: ThreadMessage }) {
  const text = useDictionary().chat.message;
  if (message.deleted) {
    return (
      <span className="flex items-center gap-1.5 italic opacity-80">
        <Ban size={14} strokeWidth={1.75} aria-hidden />
        {message.mine ? text.youDeleted : text.deleted}
      </span>
    );
  }
  return (
    <>
      {message.forwarded && (
        <span className="mb-0.5 flex items-center gap-1 text-xs italic opacity-80">
          <Forward size={12} strokeWidth={1.75} aria-hidden className="icon-flip" />
          {text.forwarded}
        </span>
      )}
      {message.replyTo && <Quote quote={message.replyTo} mine={message.mine} />}
      {message.media && <MessageMedia media={message.media} mine={message.mine} />}
      {message.location && <SharedLocation location={message.location} />}
      {message.body && (
        <span dir="auto" className={cx('block whitespace-pre-wrap', message.media && 'mt-1.5')}>
          {message.body}
        </span>
      )}
    </>
  );
}

/** The size of the map shown in a location message. */
const LOCATION_MAP = { width: 240, height: 140 };

function SharedLocation({ location }: { location: NonNullable<ThreadMessage['location']> }) {
  const text = useDictionary().chat.location;
  // The interactive map loads on the first tap, then stays for the next one.
  const [opened, setOpened] = useState(false);
  const [open, setOpen] = useState(false);

  function show() {
    setOpened(true);
    setOpen(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label={text.showMap}
        title={text.showMap}
        className="block text-start text-inherit"
      >
        <LocationMap point={location} {...LOCATION_MAP} />
        <span className="mt-1 block text-sm font-medium">{text.label}</span>
      </button>
      {opened && (
        <LocationViewer
          open={open}
          onClose={() => setOpen(false)}
          point={location}
          mapUrl={location.mapUrl}
        />
      )}
    </>
  );
}

function Tick({ receipt }: { receipt: ReceiptStatus }) {
  const text = useDictionary().chat.receipts;
  const Icon = receipt === 'sent' ? Check : CheckCheck;
  return (
    <Icon
      size={14}
      strokeWidth={2}
      aria-label={text[receipt]}
      className={receipt === 'read' ? 'text-info' : undefined}
    />
  );
}

function Meta({ message, receipt }: { message: ThreadMessage; receipt: ReceiptStatus | null }) {
  const text = useDictionary().chat;
  if (message.sending) {
    return <span className="px-1 text-xs text-text-3">{text.composer.sending}</span>;
  }
  if (!message.edited && !message.starred && !receipt) {
    return null;
  }
  return (
    <span className="flex items-center gap-1 px-1 text-xs text-text-3">
      {receipt && <Tick receipt={receipt} />}
      {message.starred && (
        <Star
          size={11}
          strokeWidth={2}
          aria-label={text.message.starred}
          className="fill-current"
        />
      )}
      {message.edited && <span>{text.message.edited}</span>}
    </span>
  );
}

export function SystemRow({ message }: { message: ThreadMessage }) {
  return (
    <li id={messageElementId(message.id)} className="my-3 flex justify-center">
      <span
        dir="auto"
        className="max-w-[85%] rounded-full bg-surface-2 px-3 py-1 text-center text-xs text-text-2"
      >
        {message.systemText}
      </span>
    </li>
  );
}

type MessageBubbleProps = {
  message: ThreadMessage;
  showAuthor: boolean;
  handlers: MessageHandlers;
  receipt: ReceiptStatus | null;
};

export function MessageBubble({ message, showAuthor, handlers, receipt }: MessageBubbleProps) {
  return (
    <li
      id={messageElementId(message.id)}
      className={cx(
        'group flex gap-2 rounded-lg transition-colors data-[flash=true]:bg-accent-subtle',
        message.mine ? 'flex-row-reverse' : 'flex-row',
        message.startsBlock ? 'mt-3' : 'mt-0.5',
      )}
    >
      {!message.mine && (
        <span className="w-6 shrink-0">
          {message.startsBlock && (
            <Avatar name={message.authorName} src={message.avatarUrl} size="sm" />
          )}
        </span>
      )}
      <div className={cx('flex max-w-[80%] flex-col', message.mine ? 'items-end' : 'items-start')}>
        {message.startsBlock && !message.sending && (
          <span className="mb-0.5 px-1 text-xs text-text-3">
            {showAuthor && !message.mine && (
              <span className="font-medium text-text-2">{message.authorName} · </span>
            )}
            <span className="tabular-nums">{message.time}</span>
          </span>
        )}
        <div className={cx('flex items-start gap-1', message.mine && 'flex-row-reverse')}>
          <div
            aria-busy={message.sending || undefined}
            className={cx(
              'rounded-2xl px-3 py-2 text-[15px] leading-snug wrap-break-word',
              message.mine ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text',
              message.sending && 'opacity-70',
            )}
          >
            <Body message={message} />
          </div>
          {!message.sending && <MessageMenu message={message} handlers={handlers} />}
        </div>
        {message.reactions.length > 0 && <Reactions message={message} onReact={handlers.onReact} />}
        <Meta message={message} receipt={receipt} />
      </div>
    </li>
  );
}
