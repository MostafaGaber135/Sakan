// Reads facts about the incoming request from Next.js headers; only actions and routes call it.
// `getClientIp` keys the per-IP rate limits, so it trusts the first proxy-forwarded address.
import 'server-only';
import { headers } from 'next/headers';

const UNKNOWN_IP = 'unknown';

export async function getClientIp() {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || requestHeaders.get('x-real-ip') || UNKNOWN_IP;
}
