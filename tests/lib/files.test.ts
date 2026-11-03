import { describe, expect, it } from 'vitest';
import {
  checkImage,
  describeRejectedFile,
  detectImageType,
  formatFileSize,
  imagePathname,
  MAX_IMAGE_BYTES,
} from '@/lib/files';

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
    expect(detectImageType(bytesOf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00))).toBe(
      'image/png',
    );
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

describe('checkImage', () => {
  const png = bytesOf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);

  it('returns the detected type of a valid image', () => {
    expect(checkImage(png)).toEqual({ ok: true, contentType: 'image/png' });
  });

  it('asks for an image when the file is empty', () => {
    expect(checkImage(bytesOf())).toEqual({ ok: false, error: 'Choose an image to upload.' });
  });

  it('rejects an image over the size limit', () => {
    const tooBig = new Uint8Array(MAX_IMAGE_BYTES + 1);
    tooBig.set(png);

    expect(checkImage(tooBig)).toEqual({
      ok: false,
      error: 'The image must be 4 MB or smaller.',
    });
  });

  it('accepts an image exactly at the size limit', () => {
    const atLimit = new Uint8Array(MAX_IMAGE_BYTES);
    atLimit.set(png);

    expect(checkImage(atLimit)).toEqual({ ok: true, contentType: 'image/png' });
  });

  it('rejects a file that is not a supported image', () => {
    expect(checkImage(textBytes('<svg></svg>'))).toEqual({
      ok: false,
      error: 'Only JPEG, PNG and WebP images are allowed.',
    });
  });
});

describe('describeRejectedFile', () => {
  it('names common non-image files', () => {
    expect(describeRejectedFile(textBytes('%PDF-1.7'))).toBe('a PDF document');
    expect(describeRejectedFile(bytesOf(0x50, 0x4b, 0x03, 0x04, 0x14))).toBe('a ZIP archive');
    expect(describeRejectedFile(textBytes('GIF89a'))).toBe('a GIF image');
    expect(describeRejectedFile(textBytes('\u0000\u0000\u0000\u0018ftypheic'))).toBe(
      'a HEIC photo',
    );
  });

  it('falls back to a plain description', () => {
    expect(describeRejectedFile(textBytes('<svg></svg>'))).toBe('a file that is not an image');
  });
});

describe('formatFileSize', () => {
  it('shows kilobytes below one megabyte and megabytes above', () => {
    expect(formatFileSize(412 * 1024)).toBe('412 KB');
    expect(formatFileSize(10)).toBe('1 KB');
    expect(formatFileSize(1.8 * 1024 * 1024)).toBe('1.8 MB');
  });
});

describe('imagePathname', () => {
  it('puts a random name with the right extension inside the folder', () => {
    expect(imagePathname('avatars/user-1', 'image/webp')).toMatch(
      /^avatars\/user-1\/[0-9a-f-]{36}\.webp$/,
    );
  });

  it('never repeats a name', () => {
    expect(imagePathname('folder', 'image/png')).not.toBe(imagePathname('folder', 'image/png'));
  });
});
