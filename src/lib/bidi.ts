// First-strong isolate (U+2068) and pop directional isolate (U+2069).
const FSI = '\u2068';
const PDI = '\u2069';

/**
 * Wraps text someone typed (a note, a building name) before it goes into a sentence, so an
 * English name inside Arabic text, or the reverse, keeps its own word order and never pulls the
 * words around it out of place. In JSX, prefer <bdi>.
 */
export function isolate(text: string) {
  return `${FSI}${text}${PDI}`;
}
