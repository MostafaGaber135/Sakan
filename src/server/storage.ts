// Stores, reads and deletes private files in Vercel Blob.
// Files are private; serve them only through routes that check access first.
import 'server-only';
import { del, get, put } from '@vercel/blob';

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

export async function deleteFile(pathname: string) {
  await del(pathname);
}
