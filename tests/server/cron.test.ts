import { afterEach, describe, expect, it, vi } from 'vitest';
import { isAuthorizedCron } from '@/server/cron';

function requestWith(authorization?: string) {
  return new Request('http://localhost/api/cron/monthly-charges', {
    headers: authorization ? { authorization } : {},
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isAuthorizedCron', () => {
  it('accepts the right secret', () => {
    vi.stubEnv('CRON_SECRET', 'top-secret');

    expect(isAuthorizedCron(requestWith('Bearer top-secret'))).toBe(true);
  });

  it.each([
    ['a wrong secret', 'Bearer wrong-secret'],
    ['no header', undefined],
    ['the secret without Bearer', 'top-secret'],
  ])('refuses %s', (_name, header) => {
    vi.stubEnv('CRON_SECRET', 'top-secret');

    expect(isAuthorizedCron(requestWith(header))).toBe(false);
  });

  it('refuses everything when no secret is configured', () => {
    vi.stubEnv('CRON_SECRET', '');

    expect(isAuthorizedCron(requestWith('Bearer '))).toBe(false);
  });
});
