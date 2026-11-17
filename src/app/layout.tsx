import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { NONCE_HEADER } from '@/lib/csp';
import { dictionaryFor, directionOf } from '@/lib/i18n';
import { appUrl } from '@/lib/app-url';
import { shareMetadata } from '@/lib/share-metadata';
import { getDictionary, getLocale } from '@/server/i18n';
import { LocaleProvider } from '@/components/i18n/locale-provider';
import localFont from 'next/font/local';
import { getThemePreference } from '@/server/theme';
import { SYSTEM_THEME_SCRIPT } from '@/lib/theme';
import { ThemeSync } from '@/components/shell/theme-sync';
import { ToastProvider } from '@/components/ui/toast';
import { MotionProvider } from '@/components/motion/motion-provider';
import { ServiceWorker } from '@/components/shell/service-worker';
import { DialogLinkInterceptor } from '@/components/shell/dialog-link-interceptor';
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

// Holds only 0-9, drawn as ٠-٩ from IBM Plex Sans Arabic. Put first in Arabic, it shows every
// number in Arabic digits while the text itself keeps 0-9 for copying, searching and typing.
const arabicDigits = localFont({
  variable: '--font-arabic-digits',
  display: 'swap',
  adjustFontFallback: false,
  preload: false,
  src: [
    { path: './fonts/sakan-arabic-digits-400.woff2', weight: '400' },
    { path: './fonts/sakan-arabic-digits-500.woff2', weight: '500' },
    { path: './fonts/sakan-arabic-digits-600.woff2', weight: '600' },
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

// Link previews are fetched by WhatsApp and the like, which don't say their language,
// so the shared card is always Arabic.
const SHARE_LOCALE = 'ar';

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  const brand = dictionary.common.brand;
  const card = dictionaryFor(SHARE_LOCALE);
  return {
    metadataBase: new URL(appUrl()),
    title: brand,
    description: dictionary.share.description,
    applicationName: brand,
    appleWebApp: { capable: true, title: brand, statusBarStyle: 'default' },
    ...shareMetadata({
      title: card.share.title,
      description: card.share.description,
      siteName: card.common.brand,
      locale: SHARE_LOCALE,
    }),
  };
}

export const viewport: Viewport = {
  themeColor: BRAND_COLOR,
};

export default async function RootLayout({ children }: LayoutProps<'/'>) {
  const [theme, locale] = await Promise.all([getThemePreference(), getLocale()]);
  const nonce = (await headers()).get(NONCE_HEADER) ?? undefined;
  const fontVariables = `${plexSans.variable} ${plexArabic.variable} ${arabicDigits.variable} ${plexMono.variable}`;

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
        <DialogLinkInterceptor />
        <LocaleProvider locale={locale}>
          <MotionProvider>
            <ToastProvider>{children}</ToastProvider>
          </MotionProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
