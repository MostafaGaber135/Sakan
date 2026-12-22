/**
 * Browsers hand us the push endpoint, so a forged subscription could point the server at any URL.
 * Only the browser push services are allowed: Chrome, Edge, Opera and Samsung use Google's, Firefox
 * uses Mozilla's, Safari uses Apple's, and older Edge uses Windows'.
 */
const PUSH_SERVICES: { host: string; subdomains: boolean }[] = [
  { host: 'fcm.googleapis.com', subdomains: false },
  { host: 'push.services.mozilla.com', subdomains: true },
  { host: 'push.apple.com', subdomains: true },
  { host: 'notify.windows.com', subdomains: true },
];

const HTTPS_PORT = '443';

function knownHost(hostname: string) {
  return PUSH_SERVICES.some(({ host, subdomains }) =>
    subdomains ? hostname.endsWith(`.${host}`) : hostname === host,
  );
}

export function isAllowedPushEndpoint(endpoint: string) {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    (url.port === '' || url.port === HTTPS_PORT) &&
    knownHost(url.hostname)
  );
}
