import { describe, expect, it } from 'vitest';
import { isolate } from '@/lib/bidi';

describe('isolate', () => {
  it('wraps text in a first-strong isolate, so its direction comes from its own letters', () => {
    expect(isolate('Tower A')).toBe('\u2068Tower A\u2069');
    expect(isolate('برج النيل')).toBe('\u2068برج النيل\u2069');
  });

  it('keeps the text itself unchanged', () => {
    const wrapped = isolate('دفعة · cash 101');
    expect(wrapped.slice(1, -1)).toBe('دفعة · cash 101');
  });
});
