import { ImageResponse } from 'next/og';
import { BRAND_COLOR } from '@/lib/brand';

const MARK_RATIO = { width: 0.32, height: 0.38, stroke: 0.08, radius: 0.2 };

/** Sakan's arch, sized to sit in a square of `size`. */
export function BrandArch({ size }: { size: number }) {
  const stroke = Math.max(2, Math.round(size * MARK_RATIO.stroke));
  const archWidth = Math.round(size * MARK_RATIO.width);
  return (
    <div
      style={{
        width: archWidth,
        height: Math.round(size * MARK_RATIO.height),
        border: `${stroke}px solid #ffffff`,
        borderBottom: 'none',
        borderTopLeftRadius: archWidth / 2,
        borderTopRightRadius: archWidth / 2,
      }}
    />
  );
}

export function brandIcon(size: number, { maskable = false } = {}) {
  const corner = maskable ? 0 : Math.round(size * MARK_RATIO.radius);

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: BRAND_COLOR,
        borderRadius: corner,
      }}
    >
      <BrandArch size={size} />
    </div>,
    { width: size, height: size },
  );
}
