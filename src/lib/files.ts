// Checks uploaded images by their magic bytes (never by the client's content type) and names stored files.
// Call `checkImage` before storing any upload, then `imagePathname` to build its private Blob path.
const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * BYTES_PER_KILOBYTE;
export const MAX_IMAGE_MEGABYTES = 4;

export const MAX_IMAGE_BYTES = MAX_IMAGE_MEGABYTES * BYTES_PER_MEGABYTE;

const IMAGE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type ImageType = keyof typeof IMAGE_EXTENSIONS;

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

const OTHER_SIGNATURES: { name: string; signature: readonly number[]; offset?: number }[] = [
  { name: 'a PDF document', signature: [0x25, 0x50, 0x44, 0x46] },
  { name: 'a ZIP archive', signature: [0x50, 0x4b, 0x03, 0x04] },
  { name: 'a GIF image', signature: [0x47, 0x49, 0x46, 0x38] },
  { name: 'a HEIC photo', signature: [0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63], offset: 4 },
];

// Names what a rejected file really is, so the error can say "We detected a ZIP archive".
export function describeRejectedFile(bytes: Uint8Array) {
  const match = OTHER_SIGNATURES.find(({ signature, offset }) =>
    hasSignature(bytes, signature, offset),
  );
  return match?.name ?? 'a file that is not an image';
}

export function formatFileSize(bytes: number) {
  if (bytes >= BYTES_PER_MEGABYTE) {
    return `${(bytes / BYTES_PER_MEGABYTE).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / BYTES_PER_KILOBYTE))} KB`;
}

export function imagePathname(folder: string, contentType: ImageType) {
  return `${folder}/${crypto.randomUUID()}.${IMAGE_EXTENSIONS[contentType]}`;
}
