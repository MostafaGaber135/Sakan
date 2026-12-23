// No imports: next/headers mocks load this, and anything importing next/headers would deadlock.

/** The request the code under test sees through next/headers. Tests change it freely. */
export type FakeRequest = {
  cookie: string;
  referer: string | null;
  ip: string;
  acceptLanguage?: string;
};

export function freshRequest(): FakeRequest {
  return { cookie: '', referer: null, ip: '203.0.113.7' };
}

export function headersOf(request: FakeRequest) {
  const headers = new Headers({ host: 'localhost:3000', 'x-forwarded-for': request.ip });
  if (request.cookie) {
    headers.set('cookie', request.cookie);
  }
  if (request.referer) {
    headers.set('referer', request.referer);
  }
  if (request.acceptLanguage) {
    headers.set('accept-language', request.acceptLanguage);
  }
  return headers;
}

/** Enough of next/headers' cookie store for the locale and theme code. */
export function cookieStoreOf(request: FakeRequest) {
  const read = () =>
    request.cookie
      .split(/;\s*/)
      .filter(Boolean)
      .map((pair) => {
        const at = pair.indexOf('=');
        return { name: pair.slice(0, at), value: decodeURIComponent(pair.slice(at + 1)) };
      });
  return {
    get: (name: string) => read().find((cookie) => cookie.name === name),
    getAll: () => read(),
    has: (name: string) => read().some((cookie) => cookie.name === name),
    set: () => {},
    delete: () => {},
  };
}
