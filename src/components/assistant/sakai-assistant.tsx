'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { RotateCcw } from 'lucide-react';
import type { MemberRole } from '@/generated/prisma/client';
import { cx } from '@/lib/class-names';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { SakaiComposer } from './sakai-composer';
import { SakaiLogo } from './sakai-logo';
import { SakaiMessages } from './sakai-messages';
import { SakaiSuggestions } from './sakai-suggestions';
import { useSakai } from './use-sakai';

// Sakai can't read chats, so chat pages don't offer it.
const CHAT_PATH = /\/workspaces\/[^/]+\/chat(\/|$)/;

const OpenSakai = createContext<(() => void) | null>(null);

/**
 * Holds Sakai's conversation for the whole workspace, so it survives moving between pages. Its
 * buttons sit in the top bar and in each page's phone header, never over the page, so they can't
 * cover a table's numbers at any scroll position.
 */
export function SakaiAssistant({
  workspaceId,
  role,
  children,
}: {
  workspaceId: string;
  role: MemberRole;
  children: ReactNode;
}) {
  const text = useDictionary().assistant;
  const [open, setOpen] = useState(false);
  const sakai = useSakai(workspaceId);
  const busy = sakai.status !== 'idle';

  return (
    <OpenSakai.Provider value={() => setOpen(true)}>
      {children}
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
        {/* Only the conversation scrolls; suggestions and the box stay put. */}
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
    </OpenSakai.Provider>
  );
}

/**
 * Opens Sakai. "bar" is the desktop top bar's labelled button; "header" is the round button at the
 * end of a phone page's header. Shows nothing where Sakai is off or on chat pages.
 */
export function SakaiLauncher({
  placement,
  className,
}: {
  placement: 'bar' | 'header';
  className?: string;
}) {
  const open = useContext(OpenSakai);
  const text = useDictionary().assistant;
  const pathname = usePathname();
  if (!open || CHAT_PATH.test(pathname)) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={open}
      aria-label={text.open}
      title={text.open}
      data-sakai-launcher={placement}
      className={cx(
        'shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        placement === 'bar'
          ? 'flex h-9 items-center gap-2 border border-border ps-1 pe-3 text-sm font-medium text-text hover:bg-surface-2'
          : 'grid size-11 place-items-center',
        className,
      )}
    >
      <SakaiLogo size={placement === 'bar' ? 28 : 32} />
      {placement === 'bar' && <span aria-hidden>{text.open}</span>}
    </button>
  );
}
