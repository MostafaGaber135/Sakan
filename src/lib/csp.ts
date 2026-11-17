import { MAP_TILE_ORIGIN } from './chat-location';
import { GEOCODER_ORIGIN } from './reverse-geocode';

export const NONCE_HEADER = 'x-nonce';
export const CSP_HEADER = 'Content-Security-Policy';

/** Chat attachments upload straight from the browser to Vercel Blob. */
const BLOB_UPLOAD_ORIGINS = 'https://vercel.com https://*.blob.vercel-storage.com';
/** Live chat updates come over Pusher's websocket, with its HTTPS fallback. */
const REALTIME_ORIGINS = 'wss://*.pusher.com https://*.pusher.com';

type PolicyOptions = { nonce: string; isDev: boolean };

/**
 * Scripts run only with this request's nonce ('strict-dynamic' lets those scripts load chunks).
 * Styles keep 'unsafe-inline' because animations write inline style attributes, which a nonce
 * cannot cover.
 */
export function buildContentSecurityPolicy({ nonce, isDev }: PolicyOptions) {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${MAP_TILE_ORIGIN}`,
    "media-src 'self' blob:",
    "font-src 'self'",
    `connect-src 'self' ${BLOB_UPLOAD_ORIGINS} ${REALTIME_ORIGINS} ${GEOCODER_ORIGIN}${isDev ? ' ws:' : ''}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function createNonce() {
  return btoa(crypto.randomUUID());
}
