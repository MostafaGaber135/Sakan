import 'server-only';
import { prisma } from '@/server/db';
import { deleteFile, storeFile } from '@/server/storage';
import { checkImage, imagePathname, MAX_IMAGE_BYTES } from '@/lib/files';

const GOOGLE_PHOTO_HOST = /^lh[3-6]\.googleusercontent\.com$/;
const DOWNLOAD_TIMEOUT_MS = 5_000;

export function isGooglePhotoUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.username === '' &&
      url.password === '' &&
      url.port === '' &&
      GOOGLE_PHOTO_HOST.test(url.hostname)
    );
  } catch {
    return false;
  }
}

/** Stops reading once the photo is bigger than any avatar we accept. */
async function readCapped(response: Response) {
  if (!response.body) {
    return null;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function downloadGooglePhoto(url: string, fetchPhoto: typeof fetch = fetch) {
  if (!isGooglePhotoUrl(url)) {
    return null;
  }
  // A redirect could lead anywhere, so it counts as a failure.
  const response = await fetchPhoto(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
    headers: { Accept: 'image/jpeg, image/png, image/webp' },
  });
  if (!response.ok) {
    return null;
  }
  const bytes = await readCapped(response);
  if (!bytes) {
    return null;
  }
  // Judged by the first bytes, whatever the Content-Type header claims.
  const image = checkImage(bytes);
  return image.ok ? { bytes, contentType: image.contentType } : null;
}

/**
 * Copies the Google photo into our storage, once Google is linked and only if the person still has
 * no photo. Any failure is logged and dropped: the avatar then shows initials.
 */
export async function importGooglePhoto(
  email: string,
  googleId: string,
  url: string,
  fetchPhoto: typeof fetch = fetch,
) {
  try {
    const user = await prisma.user.findFirst({
      where: {
        email,
        avatarPathname: null,
        accounts: { some: { providerId: 'google', accountId: googleId } },
      },
      select: { id: true },
    });
    if (!user) {
      return 'skipped' as const;
    }
    const photo = await downloadGooglePhoto(url, fetchPhoto);
    if (!photo) {
      return 'failed' as const;
    }
    const pathname = imagePathname(`avatars/${user.id}`, photo.contentType);
    await storeFile(pathname, photo.bytes, photo.contentType);
    // A photo uploaded while this one downloaded wins.
    const saved = await prisma.user.updateMany({
      where: { id: user.id, avatarPathname: null },
      data: { avatarPathname: pathname },
    });
    if (saved.count === 0) {
      await deleteFile(pathname);
      return 'skipped' as const;
    }
    return 'saved' as const;
  } catch (error) {
    console.error('[auth] could not copy the Google photo', error);
    return 'failed' as const;
  }
}
