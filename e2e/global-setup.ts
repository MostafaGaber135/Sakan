import { rmSync } from 'node:fs';
import { SESSIONS_DIR } from './session';

/** Each run signs in afresh: sessions from an earlier run may belong to a database since reseeded. */
export default function globalSetup() {
  rmSync(SESSIONS_DIR, { recursive: true, force: true });
}
