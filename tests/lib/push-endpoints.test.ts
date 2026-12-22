import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint } from '@/lib/push-endpoints';

describe('isAllowedPushEndpoint', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc:123',
    'https://updates.push.services.mozilla.com/wpush/v2/gAAAA',
    'https://web.push.apple.com/QGx2',
    'https://wns2-par02p.notify.windows.com/w/?token=BQYAAA',
    'https://fcm.googleapis.com:443/fcm/send/abc',
  ])('allows the browser push service %s', (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(true);
  });

  it.each([
    ['plain http', 'http://fcm.googleapis.com/fcm/send/abc'],
    ['an unknown host', 'https://example.com/push'],
    ['a look-alike host', 'https://fcm.googleapis.com.evil.com/fcm/send/abc'],
    ['a host that only ends the same', 'https://evilpush.apple.com.attacker.net/x'],
    ['a subdomain of a host that has none', 'https://x.fcm.googleapis.com/fcm/send/abc'],
    ['the bare domain of a subdomain-only service', 'https://push.apple.com/x'],
    ['a suffix without the dot', 'https://evilnotify.windows.com/x'],
    ['another port', 'https://fcm.googleapis.com:8443/fcm/send/abc'],
    ['credentials in the URL', 'https://user:pass@fcm.googleapis.com/fcm/send/abc'],
    ['a trailing dot', 'https://fcm.googleapis.com./fcm/send/abc'],
    ['an internal address', 'https://169.254.169.254/latest/meta-data'],
    ['localhost', 'https://localhost/push'],
    ['another scheme', 'file:///etc/passwd'],
    ['text that is not a URL', 'not a url'],
  ])('rejects %s', (_, endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(false);
  });
});
