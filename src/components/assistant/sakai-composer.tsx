'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal } from 'lucide-react';
import { ASSISTANT_MAX_QUESTION_LENGTH } from '@/lib/assistant';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/input';

type SakaiComposerProps = {
  busy: boolean;
  onAsk: (question: string) => Promise<boolean>;
};

/** The question box; it keeps the question when no answer came back, so it can be sent again. */
export function SakaiComposer({ busy, onAsk }: SakaiComposerProps) {
  const text = useDictionary().assistant;
  const [question, setQuestion] = useState('');

  async function send() {
    const asked = question;
    if (busy || asked.trim().length === 0) {
      return;
    }
    setQuestion('');
    if (!(await onAsk(asked))) {
      setQuestion(asked);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex items-end gap-2">
      <label htmlFor="sakai-question" className="sr-only">
        {text.placeholder}
      </label>
      <Textarea
        id="sakai-question"
        dir="auto"
        rows={1}
        autoComplete="off"
        maxLength={ASSISTANT_MAX_QUESTION_LENGTH}
        placeholder={text.placeholder}
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        onKeyDown={onKeyDown}
        // Grows with the question, one line to five, so a short one never shows a scrollbar.
        className="scrollbar-none field-sizing-content max-h-32 min-h-10! flex-1 resize-none!"
      />
      <Button
        type="submit"
        variant="primary"
        icon={SendHorizontal}
        iconOnly
        loading={busy}
        disabled={question.trim().length === 0}
        aria-label={text.send}
        className="icon-flip"
      />
    </form>
  );
}
