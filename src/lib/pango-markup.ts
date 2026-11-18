const RIGHT_TO_LEFT_MARK = '‏';
const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

type MarkupOptions = { rtl: boolean; color: string; opacityPercent?: number };

/**
 * Text for sharp's text renderer, which reads Pango markup. A line starting with a Latin name
 * would otherwise be laid out left to right, so Arabic lines start with a right-to-left mark.
 */
export function pangoMarkup(text: string, { rtl, color, opacityPercent = 100 }: MarkupOptions) {
  const escaped = text.replace(/[&<>"']/g, (character) => ESCAPES[character]);
  const alpha = opacityPercent < 100 ? ` fgalpha="${opacityPercent}%"` : '';
  return `<span foreground="${color}"${alpha}>${rtl ? RIGHT_TO_LEFT_MARK : ''}${escaped}</span>`;
}
