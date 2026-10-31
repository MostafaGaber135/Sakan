import { describe, expect, it } from 'vitest';
import { detectImageType } from '@/lib/files';

function bytesOf(...values: number[]) {
  return new Uint8Array(values);
}

function textBytes(text: string) {
  return new TextEncoder().encode(text);
}

describe('detectImageType', () => {
  it('detects a JPEG', () => {
    expect(detectImageType(bytesOf(0xff, 0xd8, 0xff, 0xe0, 0x00))).toBe('image/jpeg');
  });

  it('detects a PNG', () => {
    expect(
      detectImageType(bytesOf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00)),
    ).toBe('image/png');
  });

  it('detects a WebP', () => {
    expect(detectImageType(textBytes('RIFF\u0000\u0000\u0000\u0000WEBPVP8 '))).toBe('image/webp');
  });

  it.each([
    ['an HTML page', textBytes('<html><script>alert(1)</script></html>')],
    ['a PDF', textBytes('%PDF-1.7')],
    ['a RIFF file that is not WebP', textBytes('RIFF\u0000\u0000\u0000\u0000WAVEfmt ')],
    ['an empty file', bytesOf()],
    ['a file shorter than the signature', bytesOf(0xff, 0xd8)],
  ])('rejects %s', (_name, bytes) => {
    expect(detectImageType(bytes)).toBeNull();
  });
});