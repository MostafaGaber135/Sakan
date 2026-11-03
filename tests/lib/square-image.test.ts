import { describe, expect, it } from 'vitest';
import { centeredSquare } from '@/lib/square-image';

describe('centeredSquare', () => {
  it('takes the middle of a wide image', () => {
    expect(centeredSquare(2446, 194)).toEqual({ x: 1126, y: 0, side: 194 });
  });

  it('takes the middle of a tall image', () => {
    expect(centeredSquare(100, 300)).toEqual({ x: 0, y: 100, side: 100 });
  });
});
