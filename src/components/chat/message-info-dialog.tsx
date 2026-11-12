'use client';

import { readBy, type ReceiptPerson } from '@/lib/chat-receipts';
import type { ThreadMessage } from '@/lib/chat-thread';
import { formatCairoDayMonthTime } from '@/lib/format';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Avatar } from '@/components/ui/avatar';
import { Modal } from '@/components/ui/modal';

type Section = {
  title: string;
  people: ReceiptPerson[];
  time: (person: ReceiptPerson) => string | null;
};

function PeopleSection({ section, empty }: { section: Section; empty: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-text-2">{section.title}</h3>
      {section.people.length === 0 ? (
        <p className="text-sm text-text-3">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {section.people.map((person) => (
            <li key={person.id} className="flex items-center gap-3">
              <Avatar name={person.name} src={person.avatarUrl} size="sm" />
              <span className="min-w-0 flex-1 truncate">{person.name}</span>
              <span className="text-xs text-text-3 tabular-nums">{section.time(person)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type MessageInfoDialogProps = {
  message: ThreadMessage | null;
  others: ReceiptPerson[];
  onClose: () => void;
};

export function MessageInfoDialog({ message, others, onClose }: MessageInfoDialogProps) {
  const text = useDictionary().chat.messageInfo;
  const locale = useLocale();
  const at = (iso: string | null) => (iso ? formatCairoDayMonthTime(new Date(iso), locale) : null);
  const groups = message ? readBy(new Date(message.createdAt), others) : null;

  return (
    <Modal open={message !== null} onClose={onClose} title={text.title}>
      {groups && (
        <div className="flex flex-col gap-5">
          <PeopleSection
            section={{ title: text.readBy, people: groups.read, time: (p) => at(p.lastReadAt) }}
            empty={text.nobody}
          />
          <PeopleSection
            section={{
              title: text.deliveredTo,
              people: groups.delivered,
              time: (p) => at(p.lastSeenAt),
            }}
            empty={text.nobody}
          />
          {groups.waiting.length > 0 && (
            <PeopleSection
              section={{ title: text.waiting, people: groups.waiting, time: () => null }}
              empty={text.nobody}
            />
          )}
        </div>
      )}
    </Modal>
  );
}
