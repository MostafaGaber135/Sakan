import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlobNotFoundError } from '@vercel/blob';
import { prisma } from '@/server/db';
import { createUser, resetDatabase } from '../helpers';

const viewer = vi.hoisted(() => ({ id: '' }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/server/auth/auth', () => ({
  auth: { api: { getSession: async () => (viewer.id ? { user: { id: viewer.id } } : null) } },
}));
const blob = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@vercel/blob', async (original) => ({
  ...(await original<typeof import('@vercel/blob')>()),
  get: blob.get,
}));

const { GET } = await import('@/app/api/users/[userId]/avatar/route');

async function requestAvatar(userId: string) {
  return GET(new Request(`http://localhost/api/users/${userId}/avatar`), {
    params: Promise.resolve({ userId }),
  });
}

beforeEach(async () => {
  await resetDatabase();
  const user = await createUser('avatar@test.com');
  await prisma.user.update({
    where: { id: user.id },
    data: { avatarPathname: `avatars/${user.id}/photo.png` },
  });
  viewer.id = user.id;
  blob.get.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('avatar route', () => {
  it('answers 404, without calling Blob, when storage is not configured', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', '');
    vi.stubEnv('VERCEL_OIDC_TOKEN', '');

    const response = await requestAvatar(viewer.id);

    expect(response.status).toBe(404);
    expect(blob.get).not.toHaveBeenCalled();
  });

  it('answers 404 when the file is gone from Blob', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_test');
    blob.get.mockRejectedValue(new BlobNotFoundError());

    const response = await requestAvatar(viewer.id);

    expect(response.status).toBe(404);
    expect(blob.get).toHaveBeenCalledWith(`avatars/${viewer.id}/photo.png`, expect.anything());
  });

  it('serves the photo when Blob has it', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_test');
    blob.get.mockResolvedValue({
      statusCode: 200,
      stream: new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])]).stream(),
      blob: { contentType: 'image/png' },
    });

    const response = await requestAvatar(viewer.id);

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
  });

  it('answers 404 to someone signed out', async () => {
    viewer.id = '';
    expect((await requestAvatar('anyone')).status).toBe(404);
  });
});
