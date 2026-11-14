import { formatCairoDate, formatCairoDayMonth, formatCairoTime } from './format';
import type { Locale } from './i18n';

/** Someone else in a chat, as far as read receipts and "last seen" go. */
export type ReceiptPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  /** ISO time they last opened the chat. */
  lastReadAt: string | null;
  /** ISO time they last had the app open. */
  lastSeenAt: string | null;
};

export type ReceiptStatus = 'sent' | 'delivered' | 'read';

function atOrAfter(iso: string | null, moment: Date) {
  return iso !== null && new Date(iso).getTime() >= moment.getTime();
}

function hasRead(person: ReceiptPerson, sentAt: Date) {
  return atOrAfter(person.lastReadAt, sentAt);
}

function hasReceived(person: ReceiptPerson, sentAt: Date) {
  return hasRead(person, sentAt) || atOrAfter(person.lastSeenAt, sentAt);
}

/**
 * Like WhatsApp: read once everyone else opened the chat after it was sent, delivered once
 * everyone at least had the app open since, sent otherwise.
 */
export function receiptStatus(sentAt: Date, others: ReceiptPerson[]): ReceiptStatus {
  if (others.length === 0) {
    return 'sent';
  }
  if (others.every((person) => hasRead(person, sentAt))) {
    return 'read';
  }
  return others.every((person) => hasReceived(person, sentAt)) ? 'delivered' : 'sent';
}

/** Who has read a message, who only received it, and who has neither yet. */
export function readBy(sentAt: Date, others: ReceiptPerson[]) {
  return {
    read: others.filter((person) => hasRead(person, sentAt)),
    delivered: others.filter((person) => !hasRead(person, sentAt) && hasReceived(person, sentAt)),
    waiting: others.filter((person) => !hasReceived(person, sentAt)),
  };
}

type LastSeenText = {
  today: (time: string) => string;
  yesterday: (time: string) => string;
  onDay: (day: string) => string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** "last seen today at 3:10 PM", "… yesterday at …", or "… on 9 Nov", in Cairo time. */
export function lastSeenLabel(iso: string, now: Date, locale: Locale, text: LastSeenText) {
  const seen = new Date(iso);
  const day = formatCairoDate(seen, locale);
  if (day === formatCairoDate(now, locale)) {
    return text.today(formatCairoTime(seen, locale));
  }
  if (day === formatCairoDate(new Date(now.getTime() - DAY_MS), locale)) {
    return text.yesterday(formatCairoTime(seen, locale));
  }
  return text.onDay(formatCairoDayMonth(seen, locale));
}
