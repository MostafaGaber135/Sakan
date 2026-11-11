export const MAX_BATCH_SIZE = 100;
export const MAX_RATE_LIMIT_RETRIES = 3;
export const RETRY_BASE_DELAY_MS = 1000;

export type BatchOutcome = { ok: true } | { ok: false; rateLimited: boolean; message: string };

export type BatchSender<Message> = (batch: Message[]) => Promise<BatchOutcome>;

export type BatchTally = { sent: number; failed: number };

type SendOptions = { wait?: (milliseconds: number) => Promise<void> };

const defaultWait = (milliseconds: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

export function chunk<Item>(items: Item[], size: number): Item[][] {
  const chunks: Item[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}

async function sendWithRetry<Message>(
  batch: Message[],
  send: BatchSender<Message>,
  wait: (milliseconds: number) => Promise<void>,
): Promise<BatchOutcome> {
  let outcome = await send(batch);
  for (let attempt = 1; !outcome.ok && outcome.rateLimited; attempt += 1) {
    if (attempt > MAX_RATE_LIMIT_RETRIES) {
      return outcome;
    }
    await wait(RETRY_BASE_DELAY_MS * 2 ** (attempt - 1));
    outcome = await send(batch);
  }
  return outcome;
}

/** Sends messages in batches, backing off and retrying a batch the provider rate limited. */
export async function sendInBatches<Message>(
  messages: Message[],
  send: BatchSender<Message>,
  { wait = defaultWait }: SendOptions = {},
): Promise<BatchTally & { errors: string[] }> {
  const tally = { sent: 0, failed: 0, errors: [] as string[] };
  for (const batch of chunk(messages, MAX_BATCH_SIZE)) {
    const outcome = await sendWithRetry(batch, send, wait);
    if (outcome.ok) {
      tally.sent += batch.length;
    } else {
      tally.failed += batch.length;
      tally.errors.push(outcome.message);
    }
  }
  return tally;
}
