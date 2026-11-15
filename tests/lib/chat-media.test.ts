import { describe, expect, it } from 'vitest';
import {
  acceptsContentType,
  cleanFileName,
  contentDisposition,
  formatDuration,
  formatFileSize,
  isChatMediaPath,
  servesInline,
} from '@/lib/chat-media';

describe('acceptsContentType', () => {
  it('matches each kind to its own types, ignoring parameters', () => {
    expect(acceptsContentType('AUDIO', 'audio/webm;codecs=opus')).toBe(true);
    expect(acceptsContentType('IMAGE', 'image/png')).toBe(true);
    expect(acceptsContentType('IMAGE', 'image/svg+xml')).toBe(false);
    expect(acceptsContentType('FILE', 'text/html')).toBe(false);
    expect(acceptsContentType('VIDEO', 'image/png')).toBe(false);
  });
});

describe('isChatMediaPath', () => {
  it('accepts only upload names inside the chat folder', () => {
    expect(isChatMediaPath('c1', 'chats/c1/media/0b8f7f1c-2b1e-4c55.jpg')).toBe(true);
    expect(isChatMediaPath('c1', 'chats/c2/media/0b8f7f1c-2b1e-4c55.jpg')).toBe(false);
    expect(isChatMediaPath('c1', 'chats/c1/media/../avatars/x.jpg')).toBe(false);
    expect(isChatMediaPath('c1', 'avatars/u1/0b8f7f1c-2b1e-4c55.jpg')).toBe(false);
  });
});

describe('file names and serving', () => {
  it('cleans names but keeps Arabic', () => {
    expect(cleanFileName('../عقد الإيجار.pdf', 'file')).toBe('.._عقد الإيجار.pdf');
    expect(cleanFileName('   ', 'file')).toBe('file');
  });

  it('downloads anything that could run as a page', () => {
    expect(servesInline('application/pdf')).toBe(true);
    expect(servesInline('video/mp4')).toBe(true);
    expect(servesInline('text/plain')).toBe(false);
    expect(servesInline('application/zip')).toBe(false);
  });

  it('writes a header that keeps the original name', () => {
    expect(contentDisposition('عقد.pdf', false)).toBe(
      `attachment; filename="___.pdf"; filename*=UTF-8''${encodeURIComponent('عقد.pdf')}`,
    );
  });
});

describe('formatting', () => {
  it('reads sizes and durations like a phone does', () => {
    expect(formatFileSize(900)).toBe('900 B');
    expect(formatFileSize(1536)).toBe('2 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatDuration(65_400)).toBe('1:05');
  });

  it('writes the size unit in the reader language, so Arabic reads «5 كيلوبايت»', () => {
    const arabic = { bytes: 'بايت', kilobytes: 'كيلوبايت', megabytes: 'ميجابايت' };
    expect(formatFileSize(5 * 1024, arabic)).toBe('5 كيلوبايت');
    expect(formatFileSize(5 * 1024 * 1024, arabic)).toBe('5.0 ميجابايت');
  });
});
