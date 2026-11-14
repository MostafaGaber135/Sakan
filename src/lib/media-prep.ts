import { acceptsContentType, baseContentType, type MediaKind } from './chat-media';

/** Browser-only helpers that shrink photos and videos before they are uploaded. */

const IMAGE_MAX_SIDE = 2048;
const IMAGE_QUALITY = 0.8;
const IMAGE_OUTPUT_TYPE = 'image/jpeg';
/** 720p: the longest side of a compressed video. */
const VIDEO_MAX_SIDE = 1280;
const VIDEO_OUTPUT_TYPE = 'video/mp4';
const GENERIC_FILE_TYPE = 'application/octet-stream';
const METADATA_TIMEOUT_MS = 10_000;

export type PreparedMedia = {
  blob: Blob;
  contentType: string;
  fileName: string;
  width?: number;
  height?: number;
  durationMs?: number;
};

/** What a picked file is sent as; documents keep their type only when it is an allowed one. */
export function kindForFile(file: File, asDocument: boolean): MediaKind {
  if (!asDocument) {
    if (acceptsContentType('IMAGE', file.type)) {
      return 'IMAGE';
    }
    if (acceptsContentType('VIDEO', file.type)) {
      return 'VIDEO';
    }
  }
  return acceptsContentType('AUDIO', file.type) && !asDocument ? 'AUDIO' : 'FILE';
}

function renamed(fileName: string, extension: string) {
  const dot = fileName.lastIndexOf('.');
  return `${dot > 0 ? fileName.slice(0, dot) : fileName}.${extension}`;
}

/** Longest side capped at `maxSide`, aspect ratio kept, never enlarged. */
export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

async function compressImage(file: File): Promise<PreparedMedia> {
  const bitmap = await createImageBitmap(file);
  const original = { width: bitmap.width, height: bitmap.height };
  if (file.type === 'image/gif') {
    bitmap.close();
    return { blob: file, contentType: file.type, fileName: file.name, ...original };
  }
  const size = fitWithin(bitmap.width, bitmap.height, IMAGE_MAX_SIDE);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, IMAGE_OUTPUT_TYPE, IMAGE_QUALITY),
  );
  if (!blob || blob.size >= file.size) {
    return {
      blob: file,
      contentType: baseContentType(file.type),
      fileName: file.name,
      ...original,
    };
  }
  return {
    blob,
    contentType: IMAGE_OUTPUT_TYPE,
    fileName: renamed(file.name, 'jpg'),
    ...size,
  };
}

/** Width, height and length of a video or audio file, read by the browser itself. */
export function readMediaMetadata(blob: Blob, element: 'video' | 'audio') {
  return new Promise<{ width?: number; height?: number; durationMs?: number }>((resolve) => {
    const media = document.createElement(element);
    const url = URL.createObjectURL(blob);
    const done = (value: { width?: number; height?: number; durationMs?: number }) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    const timer = window.setTimeout(() => done({}), METADATA_TIMEOUT_MS);
    media.preload = 'metadata';
    media.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const durationMs = Number.isFinite(media.duration)
        ? Math.round(media.duration * 1000)
        : undefined;
      const video = media instanceof HTMLVideoElement ? media : null;
      done({
        width: video?.videoWidth || undefined,
        height: video?.videoHeight || undefined,
        durationMs,
      });
    };
    media.onerror = () => {
      window.clearTimeout(timer);
      done({});
    };
    media.src = url;
  });
}

/** Re-encodes a video to 720p MP4 with the browser's own encoder; null when it cannot. */
async function encodeVideo(file: File, onProgress: (percent: number) => void) {
  const mediabunny = await import('mediabunny');
  const input = new mediabunny.Input({
    source: new mediabunny.BlobSource(file),
    formats: mediabunny.ALL_FORMATS,
  });
  const output = new mediabunny.Output({
    format: new mediabunny.Mp4OutputFormat(),
    target: new mediabunny.BufferTarget(),
  });
  const conversion = await mediabunny.Conversion.init({
    input,
    output,
    video: (track) => {
      const landscape = track.displayWidth >= track.displayHeight;
      const longest = Math.min(VIDEO_MAX_SIDE, Math.max(track.displayWidth, track.displayHeight));
      return {
        ...(landscape ? { width: longest } : { height: longest }),
        bitrate: mediabunny.QUALITY_MEDIUM,
      };
    },
    audio: { bitrate: mediabunny.QUALITY_MEDIUM },
  });
  if (!conversion.isValid) {
    return null;
  }
  conversion.onProgress = (progress) => onProgress(Math.round(progress * 100));
  await conversion.execute();
  const buffer = output.target.buffer;
  return buffer ? new Blob([buffer], { type: VIDEO_OUTPUT_TYPE }) : null;
}

async function compressVideo(file: File, onProgress: (percent: number) => void) {
  let blob: Blob = file;
  let contentType = baseContentType(file.type);
  let fileName = file.name;
  try {
    const encoded = await encodeVideo(file, onProgress);
    if (encoded && encoded.size < file.size) {
      blob = encoded;
      contentType = VIDEO_OUTPUT_TYPE;
      fileName = renamed(file.name, 'mp4');
    }
  } catch {
    // Older browsers cannot re-encode; the original goes up if it fits the limit.
  }
  const metadata = await readMediaMetadata(blob, 'video');
  return { blob, contentType, fileName, ...metadata };
}

/** Gets a picked file ready to upload: smaller photos and videos, and their dimensions. */
export async function prepareMedia(
  file: File,
  kind: MediaKind,
  onProgress: (percent: number) => void,
): Promise<PreparedMedia> {
  if (kind === 'IMAGE') {
    return compressImage(file);
  }
  if (kind === 'VIDEO') {
    return compressVideo(file, onProgress);
  }
  const contentType = baseContentType(file.type) || GENERIC_FILE_TYPE;
  const allowed = acceptsContentType(kind, contentType) ? contentType : GENERIC_FILE_TYPE;
  const metadata = kind === 'AUDIO' ? await readMediaMetadata(file, 'audio') : {};
  return { blob: file, contentType: allowed, fileName: file.name, ...metadata };
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
};

/** A short, safe extension for the stored file's name. */
export function extensionFor(contentType: string, fileName: string) {
  const known = EXTENSIONS[baseContentType(contentType)];
  if (known) {
    return known;
  }
  const fromName = fileName.split('.').pop()?.toLowerCase() ?? '';
  return /^[a-z0-9]{1,8}$/.test(fromName) ? fromName : 'bin';
}
