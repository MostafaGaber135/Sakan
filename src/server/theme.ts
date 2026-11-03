import 'server-only';
import { cookies } from 'next/headers';
import { parseThemePreference, THEME_COOKIE } from '@/lib/theme';

export async function getThemePreference() {
  const cookieStore = await cookies();
  return parseThemePreference(cookieStore.get(THEME_COOKIE)?.value);
}
