import { describe, expect, it } from 'vitest';
import { paginate, parsePage } from '@/lib/pagination';

const items = Array.from({ length: 23 }, (_, index) => index + 1);

describe('paginate', () => {
  it('returns the requested page and its range', () => {
    const page = paginate(items, 2, 10);

    expect(page.items).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    expect(page).toMatchObject({ page: 2, pageCount: 3, total: 23, from: 11, to: 20 });
  });

  it('clamps a page past the end to the last page', () => {
    expect(paginate(items, 9, 10)).toMatchObject({ page: 3, from: 21, to: 23 });
  });

  it('handles an empty list', () => {
    expect(paginate([], 1, 10)).toMatchObject({ items: [], page: 1, pageCount: 1, from: 0, to: 0 });
  });
});

describe('parsePage', () => {
  it('accepts positive integers and falls back to the first page', () => {
    expect(parsePage('3')).toBe(3);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage(undefined)).toBe(1);
  });
});
