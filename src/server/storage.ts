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

/**
 * Blob storage needs a token, or an OIDC token with a store id. Locally it is often left out; files
 * then read as missing instead of failing the request.
 */
export function storageConfigured() {
  const env = process.env;
  return Boolean(
    env.BLOB_READ_WRITE_TOKEN?.trim() ||
    (env.VERCEL_OIDC_TOKEN?.trim() && env.BLOB_STORE_ID?.trim()),
  );
}

async function getPrivate(pathname: string, headers?: Record<string, string>) {
  if (!storageConfigured()) {
    return null;
  }
  try {
    return await get(pathname, { access: 'private', headers });
  } catch (error) {
    if (error instanceof BlobNotFoundError) {
      return null;
    }
    throw error;
  }
}

export async function readFile(pathname: string) {
  const result = await getPrivate(pathname);
  if (!result || result.statusCode !== 200) {
    return null;
  }
  return { stream: result.stream, contentType: result.blob.contentType };
}

/** Supports Range requests, which video seeking needs. */
export async function readFilePart(pathname: string, range: string | null) {
  const result = await getPrivate(pathname, range ? { range } : undefined);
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
