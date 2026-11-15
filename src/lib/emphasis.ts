export type TextPart = { text: string; bold: boolean };

const BOLD = /\*\*(.+?)\*\*/g;

/**
 * Splits a reply into plain and **bold** parts, so a model's markdown bold reads as bold instead
 * of showing its asterisks. Nothing else is interpreted, and the parts are rendered as text.
 */
export function splitEmphasis(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(BOLD)) {
    if (match.index > last) {
      parts.push({ text: text.slice(last, match.index), bold: false });
    }
    parts.push({ text: match[1], bold: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), bold: false });
  }
  return parts;
}
