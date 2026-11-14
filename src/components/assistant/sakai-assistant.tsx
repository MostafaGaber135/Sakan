'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { RotateCcw } from 'lucide-react';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { SakaiComposer } from './sakai-composer';
import { SakaiLogo } from './sakai-logo';
import { SakaiMessages } from './sakai-messages';
import { useSakai } from './use-sakai';

// The chat pages keep their own send box in this corner, and Sakai cannot read chats anyway.
const CHAT_PATH = /\/workspaces\/[^/]+\/chat(\/|$)/;

/** Sakai's floating button and its conversation window, on every workspace page but chat. */
export function SakaiAssistant({ workspaceId }: { workspaceId: string }) {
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
        className="fixed end-4 bottom-20 z-20 rounded-full shadow-3 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:end-8 md:bottom-8"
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
        {sakai.turns.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            icon={RotateCcw}
            onClick={sakai.reset}
            className="self-start"
          >
            {text.newConversation}
          </Button>
        )}
        <SakaiMessages
          turns={sakai.turns}
          question={sakai.question}
          answer={sakai.answer}
          status={sakai.status}
          failure={sakai.failure}
          truncated={sakai.truncated}
          onSuggestion={(question) => void sakai.ask(question)}
        />
        <SakaiComposer busy={busy} onAsk={sakai.ask} />
      </Modal>
    </>
  );
}
