'use client';

import { translateMessage } from '@/lib/i18n/messages';
import { useDictionary, useLocale } from './locale-provider';

/** Shows a server or validation message in the reader's language. */
export function Message({ text }: { text: string }) {
  return translateMessage(text, useLocale());
}

export function useTranslateMessage() {
  const locale = useLocale();
  return (text: string) => translateMessage(text, locale);
}

/** The "(optional)" mark after a field label. */
export function OptionalLabel() {
  return <span className="font-normal text-text-3"> ({useDictionary().common.optional})</span>;
}
