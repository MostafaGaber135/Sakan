// Reads the signed-in browser's theme preference from its cookie.
// Only the root layout and the theme action call it; pages read the theme from <html>.
import 'server-only';
import { cookies } from 'next/headers';
import { parseThemePreference, THEME_COOKIE } from '@/lib/theme';

export async function getThemePreference() {
  const cookieStore = await cookies();
  return parseThemePreference(cookieStore.get(THEME_COOKIE)?.value);
}
