'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { RotateCcw } from 'lucide-react';
import type { MemberRole } from '@/generated/prisma/client';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { SakaiComposer } from './sakai-composer';
import { SakaiLogo } from './sakai-logo';
import { SakaiMessages } from './sakai-messages';
import { SakaiSuggestions } from './sakai-suggestions';
import { useSakai } from './use-sakai';

// The chat pages keep their own send box in this corner, and Sakai cannot read chats anyway.
const CHAT_PATH = /\/workspaces\/[^/]+\/chat(\/|$)/;

/** Sakai's floating button and its conversation window, on every workspace page but chat. */
export function SakaiAssistant({ workspaceId, role }: { workspaceId: string; role: MemberRole }) {
  const text = useDictionary().assistant;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const sakai = useSakai(workspaceId);
  const busy = sakai.status !== 'idle';

  if (CHAT_PATH.test(pathname)) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={text.open}
        title={text.open}
        className="fixed inset-e-4 bottom-20 z-20 rounded-full shadow-3 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:inset-e-8 md:bottom-8"
      >
        <SakaiLogo size={56} />
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <SakaiLogo size={28} />
            {text.name}
          </span>
        }
        description={text.readOnly}
      >
        {/* Only the conversation scrolls; the suggestions and the box stay put below it. */}
        <div className="flex max-h-[calc(92dvh-11rem)] min-h-0 flex-col gap-3">
          {sakai.turns.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={sakai.reset}
              className="shrink-0 self-start"
            >
              {text.newConversation}
            </Button>
          )}
          <SakaiMessages
            role={role}
            turns={sakai.turns}
            question={sakai.question}
            answer={sakai.answer}
            status={sakai.status}
            failure={sakai.failure}
            truncated={sakai.truncated}
            onSuggestion={(question) => void sakai.ask(question)}
          />
          {sakai.turns.length > 0 && !busy && (
            <SakaiSuggestions
              role={role}
              asked={sakai.turns}
              layout="follow-up"
              onPick={(question) => void sakai.ask(question)}
            />
          )}
          <SakaiComposer busy={busy} onAsk={sakai.ask} />
        </div>
      </Modal>
    </>
  );
}
