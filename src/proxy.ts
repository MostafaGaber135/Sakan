import { NextResponse, type NextRequest } from 'next/server';
import { buildContentSecurityPolicy, createNonce, CSP_HEADER, NONCE_HEADER } from '@/lib/csp';

/** Gives every page request a fresh script nonce; Next.js reads it from the request CSP header. */
export function proxy(request: NextRequest) {
  const nonce = createNonce();
  const policy = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === 'development',
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NONCE_HEADER, nonce);
  requestHeaders.set(CSP_HEADER, policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(CSP_HEADER, policy);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: API routes, build assets, icons and the service worker carry no inline scripts.
      source: '/((?!api|_next/static|_next/image|icon|apple-icon|sw.js|manifest.webmanifest).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
