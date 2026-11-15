import type { AssistantEvent } from '@/lib/assistant';
import { eventStreamResponse } from '@/server/assistant/respond';
import { getSession } from '@/server/auth/session';
import { unauthorizedResponse } from '@/server/http';

/*
 * TEMPORARY diagnostic, to be removed once measured: sends five lines 400ms apart through the
 * same response Sakai uses, with no model behind it. If they reach the browser one by one, the
 * hosting passes streams through and any bunching comes from the model's side.
 */

const PIECES = 5;
const GAP_MS = 400;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function* slowLines(): AsyncGenerator<AssistantEvent> {
  for (let piece = 1; piece <= PIECES; piece += 1) {
    await wait(GAP_MS);
    yield { type: 'text', text: `piece ${piece} ` };
  }
  yield { type: 'done', truncated: false };
}

export async function GET() {
  if (!(await getSession())) {
    return unauthorizedResponse();
  }
  return eventStreamResponse(slowLines());
}
