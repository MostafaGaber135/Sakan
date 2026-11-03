import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseFormData, toErrorState, tryDomainOperation } from '@/lib/action-result';
import { DomainError } from '@/lib/errors';

class SampleError extends DomainError {}

function formDataOf(entries: Record<string, string>) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    formData.set(key, value);
  }
  return formData;
}

describe('DomainError', () => {
  it('keeps the message and names itself after the subclass', () => {
    const error = new SampleError('Unit not found.');

    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Unit not found.');
    expect(error.name).toBe('SampleError');
  });
});

describe('toErrorState', () => {
  it('turns a domain error into a form error', () => {
    expect(toErrorState(new SampleError('Poll not found.'))).toEqual({ error: 'Poll not found.' });
  });

  it('rethrows any other error', () => {
    const unexpected = new Error('database is down');

    expect(() => toErrorState(unexpected)).toThrow(unexpected);
  });
});

describe('tryDomainOperation', () => {
  it('returns the value of a successful operation', async () => {
    await expect(tryDomainOperation(async () => 42)).resolves.toEqual({ ok: true, value: 42 });
  });

  it('returns the form error of a domain failure', async () => {
    const result = await tryDomainOperation(async () => {
      throw new SampleError('This poll is closed.');
    });

    expect(result).toEqual({ ok: false, state: { error: 'This poll is closed.' } });
  });

  it('lets unexpected errors escape', async () => {
    await expect(
      tryDomainOperation(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
  });
});

describe('parseFormData', () => {
  const schema = z.object({ name: z.string().min(2, 'Name is too short.') });

  it('returns the parsed value when the input is valid', () => {
    expect(parseFormData(schema, formDataOf({ name: 'Nile Tower' }))).toEqual({
      ok: true,
      value: { name: 'Nile Tower' },
    });
  });

  it('returns field errors when the input is invalid', () => {
    expect(parseFormData(schema, formDataOf({ name: 'N' }))).toEqual({
      ok: false,
      state: { fieldErrors: { name: ['Name is too short.'] } },
    });
  });
});
