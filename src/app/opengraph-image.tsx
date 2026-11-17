import { ImageResponse } from 'next/og';
import { BRAND_COLOR } from '@/lib/brand';
import { BrandArch } from '@/lib/brand-icon';
import { dictionaryFor } from '@/lib/i18n';

// The text sits under the image in the card, drawn by the app that shows it, so the image
// itself carries no words and works in any language.
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = dictionaryFor('ar').share.imageAlt;

const MARK_SIZE = 420;
const TILE_RADIUS = 96;
const TILE_TINT = 'rgba(255, 255, 255, 0.12)';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: BRAND_COLOR,
      }}
    >
      <div
        style={{
          width: MARK_SIZE,
          height: MARK_SIZE,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: TILE_RADIUS,
          background: TILE_TINT,
        }}
      >
        <BrandArch size={MARK_SIZE} />
      </div>
    </div>,
    size,
  );
}
