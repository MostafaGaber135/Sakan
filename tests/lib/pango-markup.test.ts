import { describe, expect, it } from 'vitest';
import { pangoMarkup } from '@/lib/pango-markup';

describe('pangoMarkup', () => {
  it('escapes names so they cannot break the markup', () => {
    expect(pangoMarkup('Tom & <Jerry>', { rtl: false, color: '#ffffff' })).toBe(
      '<span foreground="#ffffff">Tom &amp; &lt;Jerry&gt;</span>',
    );
  });

  it('starts Arabic text with a right-to-left mark, even when a Latin name comes first', () => {
    expect(pangoMarkup('Mostafa دعاك', { rtl: true, color: '#ffffff' })).toBe(
      '<span foreground="#ffffff">‏Mostafa دعاك</span>',
    );
  });

  it('fades text when asked', () => {
    expect(pangoMarkup('سكن', { rtl: true, color: '#ffffff', opacityPercent: 78 })).toContain(
      'fgalpha="78%"',
    );
  });
});
