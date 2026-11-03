import 'server-only';
import { headers } from 'next/headers';

const UNKNOWN_IP = 'unknown';

export async function getClientIp() {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || requestHeaders.get('x-real-ip') || UNKNOWN_IP;
}
