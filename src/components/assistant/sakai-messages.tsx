'use client';

import { useEffect, useRef } from 'react';
import type { AssistantTurn } from '@/lib/assistant';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';
import { SakaiLogo } from './sakai-logo';
import type { SakaiStatus } from './use-sakai';
import type { SakaiFailure } from './request-answer';

type SakaiMessagesProps = {
  turns: AssistantTurn[];
  question: string | null;
  answer: string;
  status: SakaiStatus;
  failure: SakaiFailure | null;
  truncated: boolean;
  onSuggestion: (question: string) => void;
};

function Bubble({ turn }: { turn: AssistantTurn }) {
  const mine = turn.role === 'user';
  return (
    <li className={cx('flex', mine ? 'justify-end' : 'justify-start gap-2')}>
      {!mine && <SakaiLogo size={24} className="mt-1 shrink-0" />}
      <p
        dir="auto"
        className={cx(
          'max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap',
          mine ? 'bg-accent text-on-accent' : 'bg-surface-2 text-text',
        )}
      >
        {turn.text}
      </p>
    </li>
  );
}

function Welcome({ onSuggestion }: { onSuggestion: (question: string) => void }) {
  const text = useDictionary().assistant;
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <SakaiLogo size={48} />
      <p className="text-sm text-text-2">{text.intro}</p>
      <ul className="flex flex-wrap justify-center gap-2">
        {text.suggestions.map((suggestion) => (
          <li key={suggestion}>
            <button
              type="button"
              onClick={() => onSuggestion(suggestion)}
              className="rounded-full border border-border px-3 py-1.5 text-sm text-text-2 hover:bg-surface-2"
            >
              {suggestion}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The conversation so far, the answer being written, and how the last question went. */
export function SakaiMessages(props: SakaiMessagesProps) {
  const { turns, question, answer, status, failure, truncated, onSuggestion } = props;
  const text = useDictionary().assistant;
  const logRef = useRef<HTMLDivElement>(null);
  const waiting = status === 'thinking' || status === 'looking-up';

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [turns.length, question, answer, status]);

  if (turns.length === 0 && question === null) {
    return (
      <div className="flex flex-col gap-2">
        <Welcome onSuggestion={onSuggestion} />
        {failure && (
          <p role="alert" className="text-center text-sm text-danger-text">
            {text.failures[failure]}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      ref={logRef}
      role="log"
      aria-live="polite"
      className="flex max-h-[55dvh] flex-col gap-3 overflow-y-auto"
    >
      <ul className="flex flex-col gap-3">
        {turns.map((turn, index) => (
          <Bubble key={index} turn={turn} />
        ))}
        {question !== null && <Bubble turn={{ role: 'user', text: question }} />}
        {answer && <Bubble turn={{ role: 'assistant', text: answer }} />}
      </ul>
      {waiting && (
        <p className="text-sm text-text-3">
          {status === 'looking-up' ? text.lookingUp : text.thinking}
        </p>
      )}
      {truncated && <p className="text-sm text-text-3">{text.truncated}</p>}
      {failure && (
        <p role="alert" className="text-sm text-danger-text">
          {text.failures[failure]}
        </p>
      )}
    </div>
  );
}
