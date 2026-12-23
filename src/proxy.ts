import { NextResponse, type NextRequest } from 'next/server';
import { buildContentSecurityPolicy, createNonce, CSP_HEADER, NONCE_HEADER } from '@/lib/csp';
import { refuseDemoApiWrite } from '@/server/demo/proxy-guard';

const API_PREFIX = '/api/';

/** A fresh script nonce per page; Next.js reads it from the CSP header. */
export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith(API_PREFIX)) {
    return (await refuseDemoApiWrite(request)) ?? NextResponse.next();
  }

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
      // Pages: API routes, build assets, icons and the service worker carry no inline scripts.
      source: '/((?!api|_next/static|_next/image|icon|apple-icon|sw.js|manifest.webmanifest).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
    // API routes: only to turn away demo visitors' writes (see server/demo/proxy-guard.ts).
    '/api/:path*',
  ],
};
