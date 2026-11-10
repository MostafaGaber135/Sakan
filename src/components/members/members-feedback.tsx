'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';

type Failure = { memberId: string; message: string };

type MembersFeedback = {
  failure: Failure | null;
  report: (failure: Failure | null) => void;
};

const FeedbackContext = createContext<MembersFeedback>({ failure: null, report: () => undefined });

export function useMembersFeedback() {
  return useContext(FeedbackContext);
}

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
  const dictionary = useDictionary();
  if (!failure) {
    return null;
  }
  const isLastAdmin = failure.message === LAST_ADMIN_MESSAGE;

  return (
    <Alert
      tone="danger"
      title={<Message text={failure.message} />}
      body={isLastAdmin ? dictionary.members.lastAdminBody(workspaceName) : undefined}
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
