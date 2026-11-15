'use client';

import { useEffect, useRef } from 'react';
import type { MemberRole } from '@/generated/prisma/client';
import type { AssistantTurn } from '@/lib/assistant';
import { cx } from '@/lib/class-names';
import { splitEmphasis } from '@/lib/emphasis';
import type { Dictionary } from '@/lib/i18n';
import { useDictionary } from '@/components/i18n/locale-provider';
import { SakaiLogo } from './sakai-logo';
import { SakaiSuggestions } from './sakai-suggestions';
import type { SakaiStatus } from './use-sakai';
import type { SakaiFailure } from './request-answer';

type SakaiMessagesProps = {
  role: MemberRole;
  turns: AssistantTurn[];
  question: string | null;
  answer: string;
  status: SakaiStatus;
  failure: SakaiFailure | null;
  truncated: boolean;
  onSuggestion: (question: string) => void;
};

/** Sakai's **bold**, if it writes any, shown as bold rather than as asterisks. */
function Emphasised({ text }: { text: string }) {
  return splitEmphasis(text).map((part, index) =>
    part.bold ? <strong key={index}>{part.text}</strong> : part.text,
  );
}

type AssistantText = Dictionary['assistant'];
type WaitingStatus = 'thinking' | 'looking-up' | 'writing';

/** What Sakai is doing while the person waits for the answer. */
const WAITING_TEXT: Record<WaitingStatus, (text: AssistantText) => string> = {
  thinking: (text) => text.thinking,
  'looking-up': (text) => text.lookingUp,
  writing: (text) => text.writing,
};

function isWaiting(status: SakaiStatus): status is WaitingStatus {
  return status in WAITING_TEXT;
}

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
        {mine ? turn.text : <Emphasised text={turn.text} />}
      </p>
    </li>
  );
}

function Welcome({ role, onSuggestion }: Pick<SakaiMessagesProps, 'role' | 'onSuggestion'>) {
  const text = useDictionary().assistant;
  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <SakaiLogo size={48} />
      <p className="text-sm text-text-2">{text.intro}</p>
      <SakaiSuggestions role={role} asked={[]} layout="welcome" onPick={onSuggestion} />
    </div>
  );
}

/** The conversation so far, the answer being written, and how the last question went. */
export function SakaiMessages(props: SakaiMessagesProps) {
  const { role, turns, question, answer, status, failure, truncated, onSuggestion } = props;
  const text = useDictionary().assistant;
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [turns.length, question, answer, status]);

  if (turns.length === 0 && question === null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain">
        <Welcome role={role} onSuggestion={onSuggestion} />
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
      // The negative margin puts the scrollbar at the panel's edge instead of on the bubbles.
      className="-me-3 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pe-3"
    >
      <ul className="flex flex-col gap-3">
        {turns.map((turn, index) => (
          <Bubble key={index} turn={turn} />
        ))}
        {question !== null && <Bubble turn={{ role: 'user', text: question }} />}
        {answer && <Bubble turn={{ role: 'assistant', text: answer }} />}
      </ul>
      {isWaiting(status) && <p className="text-sm text-text-3">{WAITING_TEXT[status](text)}</p>}
      {truncated && <p className="text-sm text-text-3">{text.truncated}</p>}
      {failure && (
        <p role="alert" className="text-sm text-danger-text">
          {text.failures[failure]}
        </p>
      )}
    </div>
  );
}
