import 'server-only';
import type { AssistantEvent } from '@/lib/assistant';
import { dictionaryFor, type Locale } from '@/lib/i18n';

type Topic = Exclude<keyof ReturnType<typeof dictionaryFor>['demo']['assistant'], 'note'>;

/** Checked in order; the first topic with a matching word answers. */
const TOPICS: [Topic, RegExp][] = [
  ['balance', /رصيد|مستحق|متأخر|مديون|دفع|كشف|فلوس|balance|owe|statement|paid|pay|due/i],
  ['maintenance', /صيان|عطل|تصليح|سباك|كهربائي|اسانسير|أسانسير|maintenance|repair|broken|fix/i],
  ['expenses', /مصروف|صرف|كهرباء|مياه|نظافة|صندوق|expense|spent|spend|electric|water|fund/i],
  ['polls', /تصويت|استفتاء|صوت|poll|vote/i],
  ['announcements', /إعلان|اعلان|خبر|announcement|news/i],
  ['greeting', /^(مرحب|أهل|اهل|السلام|هاي|hi\b|hello|hey)/i],
];

export function demoTopic(question: string): Topic {
  return TOPICS.find(([, words]) => words.test(question.trim()))?.[0] ?? 'fallback';
}

const CHUNK_WORDS = 4;
const CHUNK_PAUSE_MS = 40;

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Same events as the real assistant, so the panel shows it the same way. Nothing leaves Sakan. */
export async function* cannedAssistantAnswer(
  question: string,
  locale: Locale,
): AsyncGenerator<AssistantEvent> {
  const text = dictionaryFor(locale).demo.assistant;
  const answer = `${text[demoTopic(question)]}\n\n${text.note}`;
  const words = answer.split(/(?<=\s)/);
  yield { type: 'writing' };
  for (let start = 0; start < words.length; start += CHUNK_WORDS) {
    yield { type: 'text', text: words.slice(start, start + CHUNK_WORDS).join('') };
    await pause(CHUNK_PAUSE_MS);
  }
  yield { type: 'done', truncated: false };
}
