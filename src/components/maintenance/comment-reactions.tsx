'use client';

import { startTransition, useOptimistic } from 'react';
import { cx } from '@/lib/class-names';
import {
  REACTION_EMOJIS,
  toggleInSummary,
  type ReactionEmoji,
  type ReactionSummary,
} from '@/lib/reactions';
import { toggleReactionAction } from '@/server/actions/maintenance';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { formatList } from '@/lib/format';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { useToast } from '@/components/ui/toast';

type CommentReactionsProps = {
  workspaceId: string;
  requestId: string;
  commentId: string;
  reactions: ReactionSummary[];
  viewerName: string;
};

export function CommentReactions({
  workspaceId,
  requestId,
  commentId,
  reactions,
  viewerName,
}: CommentReactionsProps) {
  const text = useDictionary().reactions;
  const locale = useLocale();
  const showToast = useToast();
  const [shown, toggleShown] = useOptimistic(reactions, (current, emoji: ReactionEmoji) =>
    toggleInSummary(current, emoji, viewerName),
  );

  function toggle(emoji: ReactionEmoji) {
    startTransition(async () => {
      toggleShown(emoji);
      const result = await toggleReactionAction(workspaceId, requestId, commentId, emoji);
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map((reaction) => (
        <button
          key={reaction.emoji}
          type="button"
          aria-pressed={reaction.mine}
          aria-label={text.summary(reaction.emoji, reaction.count, reaction.mine)}
          title={formatList(reaction.names, locale)}
          onClick={() => toggle(reaction.emoji)}
          className={cx(
            'flex h-7 items-center gap-1 rounded-full border px-2 text-sm tabular-nums',
            reaction.mine
              ? 'border-accent bg-accent-subtle text-accent-text'
              : 'border-border bg-surface text-text-2 hover:bg-surface-2',
          )}
        >
          <span aria-hidden>{reaction.emoji}</span>
          <span aria-hidden>{reaction.count}</span>
        </button>
      ))}
      <EmojiPicker
        emojis={REACTION_EMOJIS}
        columns={6}
        label={text.add}
        onPick={(emoji) => toggle(emoji as ReactionEmoji)}
      />
    </div>
  );
}
