'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Alert, type AlertTone } from './alert';
import { Button } from './button';

type Feedback = { tone: AlertTone; title: string; body?: string };

const FeedbackContext = createContext<(feedback: Feedback | null) => void>(() => undefined);
const CurrentContext = createContext<Feedback | null>(null);

export function usePageFeedback() {
  return useContext(FeedbackContext);
}

// Lets a form deep in the page report a result that the page shows at the top, as the boards do.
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
          aria-label="Dismiss"
          onClick={() => report(null)}
        />
      }
    />
  );
}
