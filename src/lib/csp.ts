import { MAP_TILE_ORIGIN } from './chat-location';

export const NONCE_HEADER = 'x-nonce';
export const CSP_HEADER = 'Content-Security-Policy';

/** Chat attachments upload straight from the browser to Vercel Blob. */
const BLOB_UPLOAD_ORIGINS = 'https://vercel.com https://*.blob.vercel-storage.com';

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
    `connect-src 'self' ${BLOB_UPLOAD_ORIGINS}${isDev ? ' ws:' : ''}`,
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
