'use client';

import { useEffect, useRef, useState } from 'react';
import { turnsForQuestion, type AssistantTurn } from '@/lib/assistant';
import { requestAnswer, type SakaiFailure } from './request-answer';

export type SakaiStatus = 'idle' | 'thinking' | 'looking-up' | 'writing' | 'answering';

const PARAGRAPH_BREAK = '\n\n';

/** One conversation with Sakai, kept only in memory: it is gone when the page reloads. */
export function useSakai(workspaceId: string) {
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [status, setStatus] = useState<SakaiStatus>('idle');
  const [failure, setFailure] = useState<SakaiFailure | null>(null);
  const [truncated, setTruncated] = useState(false);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => () => requestRef.current?.abort(), []);

  function settle(asked: string, written: string, outcome: SakaiFailure | null) {
    setQuestion(null);
    setAnswer('');
    setStatus('idle');
    if (outcome || written.trim().length === 0) {
      setFailure(outcome ?? 'failed');
      return false;
    }
    setTurns((current) => [
      ...current,
      { role: 'user', text: asked },
      { role: 'assistant', text: written },
    ]);
    return true;
  }

  /** Sends a question; resolves false when no answer came back, so the box can keep the text. */
  async function ask(text: string) {
    const asked = text.trim();
    if (asked.length === 0 || status !== 'idle') {
      return false;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setQuestion(asked);
    setFailure(null);
    setTruncated(false);
    setStatus('thinking');

    let written = '';
    let breakBeforeNextText = false;
    const outcome = await requestAnswer({
      workspaceId,
      turns: turnsForQuestion(turns, asked),
      signal: controller.signal,
      onEvent: (event) => {
        if (event.type === 'text') {
          written += (breakBeforeNextText && written ? PARAGRAPH_BREAK : '') + event.text;
          breakBeforeNextText = false;
          setAnswer(written);
          setStatus('answering');
        } else if (event.type === 'lookup') {
          breakBeforeNextText = true;
          setStatus('looking-up');
        } else if (event.type === 'writing') {
          setStatus('writing');
        } else {
          setTruncated(event.truncated);
        }
      },
    }).catch(() => 'failed' as const);

    if (controller.signal.aborted) {
      return false;
    }
    return settle(asked, written, outcome);
  }

  function reset() {
    requestRef.current?.abort();
    setTurns([]);
    setQuestion(null);
    setAnswer('');
    setStatus('idle');
    setFailure(null);
    setTruncated(false);
  }

  return { turns, question, answer, status, failure, truncated, ask, reset };
}
