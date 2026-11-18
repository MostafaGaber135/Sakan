import { describe, expect, it, vi } from 'vitest';
import {
  chunk,
  MAX_BATCH_SIZE,
  MAX_RATE_LIMIT_RETRIES,
  sendInBatches,
  type BatchOutcome,
} from '@/lib/email-batches';

const noWait = async () => {};
const OK: BatchOutcome = { ok: true };
const RATE_LIMITED: BatchOutcome = { ok: false, rateLimited: true, message: 'Too many requests' };
const REJECTED: BatchOutcome = { ok: false, rateLimited: false, message: 'Invalid from address' };

const messages = (count: number) => Array.from({ length: count }, (_, index) => `m${index}`);

describe('chunk', () => {
  it('splits into groups of the given size, keeping the remainder', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([]);
  });
});

describe('sendInBatches', () => {
  it('sends at most one full batch per provider call', async () => {
    const send = vi.fn<(batch: string[]) => Promise<BatchOutcome>>(async () => OK);

    const tally = await sendInBatches(messages(MAX_BATCH_SIZE + 1), send, { wait: noWait });

    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0][0]).toHaveLength(MAX_BATCH_SIZE);
    expect(tally).toEqual({ sent: MAX_BATCH_SIZE + 1, failed: 0, errors: [] });
  });

  it('retries a rate-limited batch with growing waits, then succeeds', async () => {
    const send = vi
      .fn<() => Promise<BatchOutcome>>()
      .mockResolvedValueOnce(RATE_LIMITED)
      .mockResolvedValueOnce(RATE_LIMITED)
      .mockResolvedValueOnce(OK);
    const wait = vi.fn<(milliseconds: number) => Promise<void>>(async () => {});

    const tally = await sendInBatches(messages(3), send, { wait });

    expect(tally.sent).toBe(3);
    expect(wait.mock.calls.map(([milliseconds]) => milliseconds)).toEqual([1000, 2000]);
  });

  it('gives up after the retry budget and reports the batch as failed', async () => {
    const send = vi.fn(async () => RATE_LIMITED);

    const tally = await sendInBatches(messages(2), send, { wait: noWait });

    expect(send).toHaveBeenCalledTimes(MAX_RATE_LIMIT_RETRIES + 1);
    expect(tally).toEqual({ sent: 0, failed: 2, errors: ['Too many requests'] });
  });

  it('can send one message at a time, pausing between sends to stay under the rate limit', async () => {
    const send = vi.fn<(batch: string[]) => Promise<BatchOutcome>>(async () => OK);
    const wait = vi.fn<(milliseconds: number) => Promise<void>>(async () => {});

    const tally = await sendInBatches(messages(3), send, { wait, size: 1, pauseMs: 500 });

    expect(send.mock.calls.map(([batch]) => batch)).toEqual([['m0'], ['m1'], ['m2']]);
    expect(wait.mock.calls.map(([milliseconds]) => milliseconds)).toEqual([500, 500]);
    expect(tally).toEqual({ sent: 3, failed: 0, errors: [] });
  });

  it('does not retry other errors and still sends the next batch', async () => {
    const send = vi
      .fn<() => Promise<BatchOutcome>>()
      .mockResolvedValueOnce(REJECTED)
      .mockResolvedValueOnce(OK);

    const tally = await sendInBatches(messages(MAX_BATCH_SIZE + 5), send, { wait: noWait });

    expect(send).toHaveBeenCalledTimes(2);
    expect(tally).toEqual({ sent: 5, failed: MAX_BATCH_SIZE, errors: ['Invalid from address'] });
  });
});
