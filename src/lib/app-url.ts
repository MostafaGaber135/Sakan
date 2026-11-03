export const PRODUCTION_URL = 'https://sakan-woad.vercel.app';

export function appUrl() {
  const configured = process.env.BETTER_AUTH_URL?.trim();
  return (configured || PRODUCTION_URL).replace(/\/+$/, '');
}

export function absoluteUrl(path: string) {
  return `${appUrl()}${path}`;
}
