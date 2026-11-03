// Plain responses shared by the route handlers: errors and private file downloads.
// Every private file goes out through `privateFileResponse`, so `nosniff` cannot be forgotten.
import 'server-only';

export function notFoundResponse() {
  return new Response('Not found', { status: 404 });
}

export function unauthorizedResponse() {
  return new Response('Unauthorized', { status: 401 });
}

export function privateFileResponse(
  stream: ReadableStream<Uint8Array>,
  contentType: string,
  cacheControl: string,
) {
  return new Response(stream, {
    headers: {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': cacheControl,
    },
  });
}

export function csvResponse(filename: string, body: string) {
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
