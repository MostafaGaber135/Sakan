import { describe, expect, it } from 'vitest';
import type { AssistantEvent } from '@/lib/assistant';
import { eventStreamResponse } from '@/server/assistant/respond';

/** A model that has not said anything yet: its first event never arrives during the test. */
async function* silentModel(): AsyncGenerator<AssistantEvent> {
  await new Promise(() => {});
}

describe('eventStreamResponse', () => {
  it('is an event stream, so proxies pass it through instead of holding it back', () => {
    const response = eventStreamResponse(silentModel());

    expect(response.headers.get('Content-Type')).toMatch(/^text\/event-stream/);
  });

  it('opens at once with about 2 KB of blank padding, before the model has said anything', async () => {
    let speak = () => {};
    async function* slowModel(): AsyncGenerator<AssistantEvent> {
      await new Promise<void>((resolve) => {
        speak = resolve;
      });
      yield { type: 'text', text: 'Hi' };
    }
    const reader = eventStreamResponse(slowModel()).body!.getReader();

    const first = await reader.read();

    const opening = new TextDecoder().decode(first.value);
    expect(opening.length).toBeGreaterThanOrEqual(2048);
    expect(opening.trim()).toBe('');
    expect(opening.endsWith('\n')).toBe(true);
    speak();
    expect(new TextDecoder().decode((await reader.read()).value)).toBe(
      '{"type":"text","text":"Hi"}\n',
    );
  });
});
