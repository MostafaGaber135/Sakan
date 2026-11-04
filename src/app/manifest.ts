import type { MetadataRoute } from 'next';
import { BRAND_BACKGROUND, BRAND_COLOR } from '@/lib/brand';
import { HOME_PATH } from '@/lib/paths';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sakan — building management',
    short_name: 'Sakan',
    description: 'Fees, expenses, maintenance and announcements for your building.',
    start_url: HOME_PATH,
    scope: HOME_PATH,
    display: 'standalone',
    background_color: BRAND_BACKGROUND,
    theme_color: BRAND_COLOR,
    icons: [
      { src: '/icon/192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
