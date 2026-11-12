import 'server-only';
import { BlobNotFoundError, del, get, head, put } from '@vercel/blob';

export async function storeFile(pathname: string, bytes: Uint8Array, contentType: string) {
  const blob = await put(pathname, Buffer.from(bytes), {
    access: 'private',
    contentType,
    addRandomSuffix: false,
  });
  return blob.pathname;
}

export async function readFile(pathname: string) {
  const result = await get(pathname, { access: 'private' });
  if (!result || result.statusCode !== 200) {
    return null;
  }
  return { stream: result.stream, contentType: result.blob.contentType };
}

/** Reads a file, or the part a browser asked for with a Range header (needed to seek in videos). */
export async function readFilePart(pathname: string, range: string | null) {
  const result = await get(pathname, {
    access: 'private',
    headers: range ? { range } : undefined,
  });
  if (!result || result.statusCode !== 200) {
    return null;
  }
  return {
    stream: result.stream,
    contentType: result.blob.contentType,
    contentRange: result.headers.get('content-range'),
    contentLength: result.headers.get('content-length'),
  };
}

/** The size and type of a stored file, or null when nothing was uploaded there. */
export async function describeFile(pathname: string) {
  try {
    const blob = await head(pathname);
    return { sizeBytes: blob.size, contentType: blob.contentType };
  } catch (error) {
    if (error instanceof BlobNotFoundError) {
      return null;
    }
    throw error;
  }
}

export async function deleteFile(pathname: string) {
  await del(pathname);
}
