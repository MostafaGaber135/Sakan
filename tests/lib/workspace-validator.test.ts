import { describe, expect, it } from 'vitest';
import { createWorkspaceSchema } from '@/lib/validators/workspace';

const base = { name: 'Nile Tower', address: 'Tahrir Street' };

describe('createWorkspaceSchema location', () => {
  it('reads the picked spot from the form text', () => {
    const result = createWorkspaceSchema.parse({
      ...base,
      latitude: '30.0459',
      longitude: '31.2243',
    });

    expect(result).toMatchObject({ latitude: 30.0459, longitude: 31.2243 });
  });

  it('treats empty fields as no pin', () => {
    const result = createWorkspaceSchema.parse({ ...base, latitude: '', longitude: '' });

    expect(result.latitude).toBeUndefined();
    expect(result.longitude).toBeUndefined();
  });

  it('refuses half a location', () => {
    expect(createWorkspaceSchema.safeParse({ ...base, latitude: '30.04' }).success).toBe(false);
  });

  it('refuses a spot off the map', () => {
    expect(
      createWorkspaceSchema.safeParse({ ...base, latitude: '120', longitude: '31' }).success,
    ).toBe(false);
  });
});
