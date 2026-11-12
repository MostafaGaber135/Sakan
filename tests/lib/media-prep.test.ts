import { describe, expect, it } from 'vitest';
import { extensionFor, fitWithin, kindForFile } from '@/lib/media-prep';

function file(name: string, type: string) {
  return new File(['x'], name, { type });
}

describe('kindForFile', () => {
  it('sends photos and videos as media, everything else as a file', () => {
    expect(kindForFile(file('a.jpg', 'image/jpeg'), false)).toBe('IMAGE');
    expect(kindForFile(file('a.mov', 'video/quicktime'), false)).toBe('VIDEO');
    expect(kindForFile(file('a.mp3', 'audio/mpeg'), false)).toBe('AUDIO');
    expect(kindForFile(file('a.svg', 'image/svg+xml'), false)).toBe('FILE');
    expect(kindForFile(file('a.pdf', 'application/pdf'), false)).toBe('FILE');
  });

  it('keeps a photo as a document when sent as one', () => {
    expect(kindForFile(file('a.jpg', 'image/jpeg'), true)).toBe('FILE');
  });
});

describe('fitWithin', () => {
  it('caps the longest side without enlarging', () => {
    expect(fitWithin(4000, 3000, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(fitWithin(1080, 1920, 1280)).toEqual({ width: 720, height: 1280 });
    expect(fitWithin(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });
});

describe('extensionFor', () => {
  it('uses the type, then a safe extension from the name', () => {
    expect(extensionFor('audio/webm;codecs=opus', 'voice')).toBe('webm');
    expect(extensionFor('application/pdf', 'Lease.PDF')).toBe('pdf');
    expect(extensionFor('application/octet-stream', 'archive.tar.gz')).toBe('gz');
    expect(extensionFor('application/octet-stream', 'weird.name!')).toBe('bin');
  });
});
