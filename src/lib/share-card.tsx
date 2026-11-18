import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { BRAND_COLOR } from '@/lib/brand';
import { BrandArch } from '@/lib/brand-icon';
import { dictionaryFor, directionOf, type Locale } from '@/lib/i18n';
import { pangoMarkup } from '@/lib/pango-markup';

export const SHARE_CARD_SIZE = { width: 1200, height: 630 };

// Listed in next.config.ts (outputFileTracingIncludes) so it ships with the server on Vercel.
const FONT_PATH = join(process.cwd(), 'assets/og/IBMPlexSansArabic-SemiBold.ttf');
const FONT_FACE = 'IBM Plex Sans Arabic SemiBold';
const PADDING = 80;
const MARK_TILE = 112;
const MARK_GAP = 24;
const LINE_GAP = 14;
const TEXT_WIDTH = SHARE_CARD_SIZE.width - PADDING * 2;
const WHITE = '#ffffff';
const SOFT = 78;
// At 72 dpi a Pango point is one pixel, so font sizes below are in pixels.
const PIXEL_DPI = 72;

type ShareCard = {
  brand: string;
  title: string;
  /** A short line above the title, such as who sent an invitation. */
  eyebrow?: string;
  subtitle?: string;
  locale: Locale;
};

type TextBlock = { data: Buffer; width: number; height: number };

// The image library measures joined Arabic letters wrongly, so sharp (Pango) draws the text.
async function drawText(
  text: string,
  size: number,
  rtl: boolean,
  soft = false,
): Promise<TextBlock> {
  const { data, info } = await sharp({
    text: {
      text: pangoMarkup(text, { rtl, color: WHITE, opacityPercent: soft ? SOFT : 100 }),
      font: `${FONT_FACE} ${size}`,
      fontfile: FONT_PATH,
      width: TEXT_WIDTH,
      align: rtl ? 'right' : 'left',
      dpi: PIXEL_DPI,
      rgba: true,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function background(rtl: boolean) {
  const image = new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        justifyContent: rtl ? 'flex-end' : 'flex-start',
        padding: PADDING,
        background: BRAND_COLOR,
      }}
    >
      <div
        style={{
          width: MARK_TILE,
          height: MARK_TILE,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 28,
          background: 'rgba(255, 255, 255, 0.14)',
        }}
      >
        <BrandArch size={MARK_TILE} />
      </div>
    </div>,
    SHARE_CARD_SIZE,
  );
  return Buffer.from(await image.arrayBuffer());
}

/** Where a block starts on the line, from the reading side. */
function leftOf(block: TextBlock, rtl: boolean, inset = 0) {
  return rtl ? SHARE_CARD_SIZE.width - PADDING - inset - block.width : PADDING + inset;
}

function pngResponse(png: Buffer) {
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}

export async function shareCardImage(card: ShareCard) {
  const rtl = directionOf(card.locale) === 'rtl';
  const base = await background(rtl);
  try {
    return pngResponse(await withText(base, card, rtl));
  } catch (error) {
    // A missing text library on the server should cost the words, not the whole preview.
    console.error('[share-card] text could not be drawn', error);
    return pngResponse(base);
  }
}

async function withText(
  base: Buffer,
  { brand, title, eyebrow, subtitle }: ShareCard,
  rtl: boolean,
) {
  const [brandBlock, ...stack] = await Promise.all([
    drawText(brand, 52, rtl),
    ...(eyebrow ? [drawText(eyebrow, 38, rtl, true)] : []),
    drawText(title, 76, rtl),
    ...(subtitle ? [drawText(subtitle, 34, rtl, true)] : []),
  ]);

  // The title block sits at the bottom, built upwards from the last line.
  let top = SHARE_CARD_SIZE.height - PADDING;
  const placed = stack.reverse().map((block) => {
    top -= block.height;
    const layer = { input: block.data, top, left: leftOf(block, rtl) };
    top -= LINE_GAP;
    return layer;
  });

  return sharp(base)
    .composite([
      {
        input: brandBlock.data,
        top: PADDING + Math.round((MARK_TILE - brandBlock.height) / 2),
        left: leftOf(brandBlock, rtl, MARK_TILE + MARK_GAP),
      },
      ...placed,
    ])
    .png()
    .toBuffer();
}

// Link previews don't say their language, so the general card is Arabic.
const GENERAL_LOCALE = 'ar';

export function generalShareCardImage() {
  const text = dictionaryFor(GENERAL_LOCALE);
  return shareCardImage({
    brand: text.common.brand,
    title: text.share.imageTitle,
    subtitle: text.share.description,
    locale: GENERAL_LOCALE,
  });
}
