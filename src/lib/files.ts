// Checks uploaded images by their magic bytes (never by the client's content type) and names stored files.
// Call `checkImage` before storing any upload, then `imagePathname` to build its private Blob path.

const BYTES_PER_MEGABYTE = 1024 * 1024;
const MAX_IMAGE_MEGABYTES = 4;

export const MAX_IMAGE_BYTES = MAX_IMAGE_MEGABYTES * BYTES_PER_MEGABYTE;

export const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type ImageType = keyof typeof IMAGE_EXTENSIONS;

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50];
const WEBP_SIGNATURE_OFFSET = 8;

function hasSignature(bytes: Uint8Array, signature: readonly number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (hasSignature(bytes, JPEG_SIGNATURE)) {
    return 'image/jpeg';
  }
  if (hasSignature(bytes, PNG_SIGNATURE)) {
    return 'image/png';
  }
  if (
    hasSignature(bytes, RIFF_SIGNATURE) &&
    hasSignature(bytes, WEBP_SIGNATURE, WEBP_SIGNATURE_OFFSET)
  ) {
    return 'image/webp';
  }
  return null;
}

type ImageCheck = { ok: true; contentType: ImageType } | { ok: false; error: string };

export function checkImage(bytes: Uint8Array): ImageCheck {
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'Choose an image to upload.' };
  }
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return { ok: false, error: `The image must be ${MAX_IMAGE_MEGABYTES} MB or smaller.` };
  }

  const contentType = detectImageType(bytes);
  if (!contentType) {
    return { ok: false, error: 'Only JPEG, PNG and WebP images are allowed.' };
  }
  return { ok: true, contentType };
}

export function imagePathname(folder: string, contentType: ImageType) {
  return `${folder}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[contentType]}`;
}
