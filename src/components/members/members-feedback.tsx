'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

type Failure = { memberId: string; message: string };

type MembersFeedback = {
  failure: Failure | null;
  report: (failure: Failure | null) => void;
};

const FeedbackContext = createContext<MembersFeedback>({ failure: null, report: () => undefined });

export function useMembersFeedback() {
  return useContext(FeedbackContext);
}

// Row actions report failures here so the page can show them at the top, next to the list.
export function MembersFeedbackProvider({ children }: { children: ReactNode }) {
  const [failure, setFailure] = useState<Failure | null>(null);
  return (
    <FeedbackContext.Provider value={{ failure, report: setFailure }}>
      {children}
    </FeedbackContext.Provider>
  );
}

const LAST_ADMIN_MESSAGE = 'A workspace needs at least one admin.';

export function MembersAlert({ workspaceName }: { workspaceName: string }) {
  const { failure, report } = useMembersFeedback();
  if (!failure) {
    return null;
  }
  const isLastAdmin = failure.message === LAST_ADMIN_MESSAGE;

  return (
    <Alert
      tone="danger"
      title={failure.message}
      body={
        isLastAdmin
          ? `You're the only admin of ${workspaceName}. Make someone else an admin before changing your own role.`
          : undefined
      }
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
