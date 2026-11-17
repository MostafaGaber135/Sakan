export const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;

export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export const COMPOSER_EMOJIS = [
  '😀',
  '😂',
  '😊',
  '😍',
  '🙂',
  '😉',
  '😅',
  '😢',
  '😡',
  '😮',
  '🤔',
  '🙏',
  '👍',
  '👎',
  '👏',
  '💪',
  '❤️',
  '🔥',
  '✅',
  '❌',
  '⚠️',
  '🔧',
  '🛠️',
  '💡',
  '🚿',
  '🚰',
  '🔌',
  '🧹',
  '🚪',
  '🪟',
  '🛗',
  '🎉',
] as const;

export function isReactionEmoji(value: string): value is ReactionEmoji {
  return (REACTION_EMOJIS as readonly string[]).includes(value);
}

export type ReactionRow = { emoji: string; userId: string; userName: string };

export type ReactionSummary = {
  emoji: ReactionEmoji;
  count: number;
  mine: boolean;
  names: string[];
};

export function summarizeReactions(rows: ReactionRow[], viewerId: string): ReactionSummary[] {
  return REACTION_EMOJIS.flatMap((emoji) => {
    const matching = rows.filter((row) => row.emoji === emoji);
    if (matching.length === 0) {
      return [];
    }
    return [
      {
        emoji,
        count: matching.length,
        mine: matching.some((row) => row.userId === viewerId),
        names: matching.map((row) => row.userName),
      },
    ];
  });
}

/** Lets the UI show the change before the server answers. */
export function toggleInSummary(
  summary: ReactionSummary[],
  emoji: ReactionEmoji,
  viewerName: string,
): ReactionSummary[] {
  const current = summary.find((item) => item.emoji === emoji);
  const toggled = toggledEntry(current, emoji, viewerName);
  const next = summary.filter((item) => item.emoji !== emoji).concat(toggled ? [toggled] : []);
  return REACTION_EMOJIS.flatMap((item) => next.filter((entry) => entry.emoji === item));
}

function toggledEntry(
  current: ReactionSummary | undefined,
  emoji: ReactionEmoji,
  viewerName: string,
): ReactionSummary | null {
  if (!current) {
    return { emoji, count: 1, mine: true, names: [viewerName] };
  }
  if (!current.mine) {
    return {
      ...current,
      count: current.count + 1,
      mine: true,
      names: [...current.names, viewerName],
    };
  }
  if (current.count === 1) {
    return null;
  }
  const names = current.names.filter((name) => name !== viewerName);
  return { ...current, count: current.count - 1, mine: false, names };
}

export function insertAtCursor(text: string, start: number, end: number, emoji: string) {
  const before = text.slice(0, start);
  const after = text.slice(end);
  return { text: `${before}${emoji}${after}`, caret: start + emoji.length };
}
