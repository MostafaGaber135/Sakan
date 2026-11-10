export const NONCE_HEADER = 'x-nonce';
export const CSP_HEADER = 'Content-Security-Policy';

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
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? ' ws:' : ''}`,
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
