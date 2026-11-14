import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { NONCE_HEADER } from '@/lib/csp';
import { directionOf } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import localFont from 'next/font/local';
import { getThemePreference } from '@/server/theme';
import { SYSTEM_THEME_SCRIPT } from '@/lib/theme';
import { ThemeSync } from '@/components/shell/theme-sync';
import { ToastProvider } from '@/components/ui/toast';
import { MotionProvider } from '@/components/motion/motion-provider';
import { ServiceWorker } from '@/components/shell/service-worker';
import { BRAND_COLOR } from '@/lib/brand';
import './globals.css';

const plexSans = localFont({
  variable: '--font-plex-sans',
  display: 'swap',
  src: [
    { path: './fonts/ibm-plex-sans-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/ibm-plex-sans-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/ibm-plex-sans-latin-600-normal.woff2', weight: '600' },
  ],
});

const plexArabic = localFont({
  variable: '--font-plex-arabic',
  display: 'swap',
  src: [
    { path: './fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2', weight: '400' },
    { path: './fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2', weight: '500' },
    { path: './fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2', weight: '600' },
  ],
});

const plexMono = localFont({
  variable: '--font-plex-mono',
  display: 'swap',
  src: [
    { path: './fonts/ibm-plex-mono-latin-400-normal.woff2', weight: '400' },
    { path: './fonts/ibm-plex-mono-latin-500-normal.woff2', weight: '500' },
  ],
});

export async function generateMetadata(): Promise<Metadata> {
  const brand = (await getDictionary()).common.brand;
  return {
    title: brand,
    description: 'Building & compound management platform',
    applicationName: brand,
    appleWebApp: { capable: true, title: brand, statusBarStyle: 'default' },
  };
}

export const viewport: Viewport = {
  themeColor: BRAND_COLOR,
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [theme, locale] = await Promise.all([getThemePreference(), getLocale()]);
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  const fontVariables = `${plexSans.variable} ${plexArabic.variable} ${plexMono.variable}`;

  return (
    <html
      lang={locale}
      dir={directionOf(locale)}
      data-theme={theme === 'system' ? undefined : theme}
      className={`${fontVariables} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeSync preference={theme} />
        <ServiceWorker />
        <LocaleProvider locale={locale}>
          <MotionProvider>
            <ToastProvider>{children}</ToastProvider>
          </MotionProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
