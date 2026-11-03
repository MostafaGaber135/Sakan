import { describe, expect, it } from 'vitest';
import { readUploadedBytes } from '@/lib/uploads';

describe('readUploadedBytes', () => {
  it('returns the bytes of an uploaded file', async () => {
    const formData = new FormData();
    formData.set('photo', new File([new Uint8Array([1, 2, 3])], 'photo.png'));

    expect(await readUploadedBytes(formData, 'photo')).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('returns null when the field is missing', async () => {
    expect(await readUploadedBytes(new FormData(), 'photo')).toBeNull();
  });

  it('returns null when the field holds text instead of a file', async () => {
    const formData = new FormData();
    formData.set('photo', 'not a file');

    expect(await readUploadedBytes(formData, 'photo')).toBeNull();
  });
});
