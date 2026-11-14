/** Per-person chat settings: mute, pin and archive, as WhatsApp has them. */

const HOUR_MS = 60 * 60 * 1000;

export const MUTE_OPTIONS = ['8h', '1w', 'always'] as const;
export type MuteOption = (typeof MUTE_OPTIONS)[number];

/** "Always" is stored as a date far enough ahead that it never runs out. */
const ALWAYS = new Date(Date.UTC(9999, 0, 1));

const MUTE_LENGTH_MS: Record<Exclude<MuteOption, 'always'>, number> = {
  '8h': 8 * HOUR_MS,
  '1w': 7 * 24 * HOUR_MS,
};

export const MAX_PINNED_CHATS = 3;

export function isMuteOption(value: string): value is MuteOption {
  return (MUTE_OPTIONS as readonly string[]).includes(value);
}

export function muteUntil(option: MuteOption, now: Date) {
  return option === 'always' ? ALWAYS : new Date(now.getTime() + MUTE_LENGTH_MS[option]);
}

export function isMuted(mutedUntil: Date | null, now: Date) {
  return mutedUntil !== null && mutedUntil.getTime() > now.getTime();
}

/** An archived chat comes back to the list as soon as a newer message arrives. */
export function isArchived(archivedAt: Date | null, lastMessageAt: Date | null) {
  if (!archivedAt) {
    return false;
  }
  return !lastMessageAt || lastMessageAt.getTime() <= archivedAt.getTime();
}

type Sortable = { pinnedAt: Date | null; activityAt: Date };

/** Pinned chats first, the most recently pinned on top; then the rest by latest activity. */
export function byPinThenActivity(first: Sortable, second: Sortable) {
  if (first.pinnedAt && second.pinnedAt) {
    return second.pinnedAt.getTime() - first.pinnedAt.getTime();
  }
  if (first.pinnedAt || second.pinnedAt) {
    return first.pinnedAt ? -1 : 1;
  }
  return second.activityAt.getTime() - first.activityAt.getTime();
}
