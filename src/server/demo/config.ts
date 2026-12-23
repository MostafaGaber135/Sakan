import 'server-only';

/** The demo buttons, and every demo session, work only while this is exactly "true". */
export function demoEnabled() {
  return process.env.DEMO_ENABLED?.trim() === 'true';
}
