export type TextPart = { text: string; bold: boolean };

const BOLD = /\*\*(.+?)\*\*/g;

/**
 * Shows a model's **bold** as bold instead of asterisks. Nothing else is parsed, and it all renders
 * as text.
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
