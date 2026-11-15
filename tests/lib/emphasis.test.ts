import { describe, expect, it } from 'vitest';
import { splitEmphasis } from '@/lib/emphasis';

describe('splitEmphasis', () => {
  it('turns **words** into a bold part without the asterisks', () => {
    expect(splitEmphasis('الطلب **مش متسند لحد** لسه.')).toEqual([
      { text: 'الطلب ', bold: false },
      { text: 'مش متسند لحد', bold: true },
      { text: ' لسه.', bold: false },
    ]);
  });

  it('leaves text without bold, or with a lone asterisk, as it is', () => {
    expect(splitEmphasis('No bold here')).toEqual([{ text: 'No bold here', bold: false }]);
    expect(splitEmphasis('2 * 3 = 6')).toEqual([{ text: '2 * 3 = 6', bold: false }]);
  });

  it('handles several bold parts and one at the very start', () => {
    expect(splitEmphasis('**A** and **B**')).toEqual([
      { text: 'A', bold: true },
      { text: ' and ', bold: false },
      { text: 'B', bold: true },
    ]);
  });
});
