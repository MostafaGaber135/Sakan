import 'server-only';
import { emailLanguage } from '@/lib/emails';
import { parseLocale } from '@/lib/i18n';
import { prisma } from '@/server/db';
import { getLocale } from '@/server/i18n';

export function storedEmailLanguage(storedLocale: string | null | undefined) {
  return emailLanguage(parseLocale(storedLocale));
}

export async function requesterEmailLanguage(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
  return emailLanguage(user?.locale ? parseLocale(user.locale) : await getLocale());
}

export async function currentEmailLanguage() {
  return emailLanguage(await getLocale());
}
