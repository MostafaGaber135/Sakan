import { describe, expect, it } from 'vitest';
import { applicationServerKey } from '@/lib/push-keys';

describe('applicationServerKey', () => {
  it('decodes URL-safe base64 without padding', () => {
    // "-_8" is the URL-safe form of "+/8", the bytes 0xfb 0xff.
    expect([...applicationServerKey('-_8')]).toEqual([0xfb, 0xff]);
    expect([...applicationServerKey('AQID')]).toEqual([1, 2, 3]);
  });
});
