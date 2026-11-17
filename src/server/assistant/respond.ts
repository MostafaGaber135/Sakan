import 'server-only';
import type { AssistantEvent } from '@/lib/assistant';
import { failureReason } from './run';

const encoder = new TextEncoder();

function encode(event: AssistantEvent) {
  return encoder.encode(`${JSON.stringify(event)}\n`);
}

/** Sent first so the response starts flowing right away. */
const OPENING = encoder.encode('\n');

/**
 * Labelled as an event stream because proxies (Vercel's too) pass those through right away instead
 * of holding them.
 */
export function eventStreamResponse(events: AsyncGenerator<AssistantEvent>) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(OPENING);
    },
    async pull(controller) {
      try {
        const next = await events.next();
        if (next.done) {
          controller.close();
          return;
        }
        controller.enqueue(encode(next.value));
      } catch (error) {
        controller.enqueue(encode({ type: 'error', reason: failureReason(error) }));
        controller.close();
      }
    },
    async cancel() {
      await events.return(undefined);
    },
  });
  return new Response(body, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      // no-transform and X-Accel-Buffering keep proxies from compressing or holding the stream,
      // so each line reaches the browser as it is written.
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
