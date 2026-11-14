'use client';

import type { MemberRole } from '@/generated/prisma/client';
import type { AssistantTurn } from '@/lib/assistant';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';

/** How many follow-up questions sit above the box once the conversation has started. */
const FOLLOW_UP_COUNT = 3;

type SakaiSuggestionsProps = {
  role: MemberRole;
  asked: AssistantTurn[];
  layout: 'welcome' | 'follow-up';
  onPick: (question: string) => void;
};

/** Questions that fit the person's role, leaving out the ones already asked. */
export function SakaiSuggestions({ role, asked, layout, onPick }: SakaiSuggestionsProps) {
  const text = useDictionary().assistant;
  const askedTexts = new Set(asked.filter((turn) => turn.role === 'user').map((turn) => turn.text));
  const fresh = text.suggestions[role].filter((suggestion) => !askedTexts.has(suggestion));
  const shown = layout === 'welcome' ? fresh : fresh.slice(0, FOLLOW_UP_COUNT);
  if (shown.length === 0) {
    return null;
  }

  return (
    <ul
      aria-label={text.moreQuestions}
      className={cx(
        'flex shrink-0 gap-2',
        layout === 'welcome'
          ? 'flex-wrap justify-center'
          : '-mx-1 scrollbar-none snap-x overflow-x-auto mask-[linear-gradient(to_right,transparent,black_16px,black_calc(100%-16px),transparent)] px-1',
      )}
    >
      {shown.map((suggestion) => (
        <li key={suggestion} className="shrink-0 snap-start">
          <button
            type="button"
            onClick={() => onPick(suggestion)}
            className="rounded-full border border-border px-3 py-1.5 text-sm whitespace-nowrap text-text-2 hover:bg-surface-2"
          >
            {suggestion}
          </button>
        </li>
      ))}
    </ul>
  );
}
