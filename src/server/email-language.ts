import 'server-only';
import { emailLanguage } from '@/lib/emails';
import { parseLocale } from '@/lib/i18n';
import { prisma } from '@/server/db';
import { getLocale } from '@/server/i18n';

/** Mail to someone else: their saved language, or the app default when they never chose one. */
export function storedEmailLanguage(storedLocale: string | null | undefined) {
  return emailLanguage(parseLocale(storedLocale));
}

/** Mail to the person making this request: their saved language, else the one this request uses. */
export async function requesterEmailLanguage(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
  return emailLanguage(user?.locale ? parseLocale(user.locale) : await getLocale());
}

/** Mail written on behalf of the person making this request, such as an invitation. */
export async function currentEmailLanguage() {
  return emailLanguage(await getLocale());
}
