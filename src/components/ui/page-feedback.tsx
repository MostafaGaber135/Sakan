'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Alert, type AlertTone } from './alert';
import { Button } from './button';
import { useDictionary } from '@/components/i18n/locale-provider';

type Feedback = { tone: AlertTone; title: ReactNode; body?: ReactNode };

const FeedbackContext = createContext<(feedback: Feedback | null) => void>(() => undefined);
const CurrentContext = createContext<Feedback | null>(null);

export function usePageFeedback() {
  return useContext(FeedbackContext);
}

export function PageFeedbackProvider({ children }: { children: ReactNode }) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  return (
    <FeedbackContext.Provider value={setFeedback}>
      <CurrentContext.Provider value={feedback}>{children}</CurrentContext.Provider>
    </FeedbackContext.Provider>
  );
}

export function PageFeedbackAlert() {
  const feedback = useContext(CurrentContext);
  const report = usePageFeedback();
  const dictionary = useDictionary();
  if (!feedback) {
    return null;
  }
  return (
    <Alert
      tone={feedback.tone}
      title={feedback.title}
      body={feedback.body}
      action={
        <Button
          variant="ghost"
          size="xs"
          iconOnly
          icon={X}
          aria-label={dictionary.common.dismiss}
          onClick={() => report(null)}
        />
      }
    />
  );
}
