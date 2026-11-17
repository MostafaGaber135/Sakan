import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, createNonce } from '@/lib/csp';

function directive(policy: string, name: string) {
  return policy.split('; ').find((part) => part.startsWith(`${name} `));
}

describe('buildContentSecurityPolicy', () => {
  it('allows only scripts carrying the request nonce in production', () => {
    const policy = buildContentSecurityPolicy({ nonce: 'abc123', isDev: false });

    expect(directive(policy, 'script-src')).toBe(
      "script-src 'self' 'nonce-abc123' 'strict-dynamic'",
    );
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(policy).not.toContain('unsafe-eval');
    expect(directive(policy, 'connect-src')).toBe(
      "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com wss://*.pusher.com https://*.pusher.com https://nominatim.openstreetmap.org",
    );
    expect(directive(policy, 'media-src')).toBe("media-src 'self' blob:");
    expect(directive(policy, 'img-src')).toBe(
      "img-src 'self' data: blob: https://tile.openstreetmap.org",
    );
  });

  it('adds eval and the dev socket only in development', () => {
    const policy = buildContentSecurityPolicy({ nonce: 'n', isDev: true });

    expect(directive(policy, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(policy, 'connect-src')).toBe(
      "connect-src 'self' https://vercel.com https://*.blob.vercel-storage.com wss://*.pusher.com https://*.pusher.com https://nominatim.openstreetmap.org ws:",
    );
  });

  it('keeps framing, plugins and the service worker locked to this origin', () => {
    const policy = buildContentSecurityPolicy({ nonce: 'n', isDev: false });

    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("worker-src 'self'");
  });
});

describe('createNonce', () => {
  it('is different on every call', () => {
    expect(createNonce()).not.toBe(createNonce());
  });
});
