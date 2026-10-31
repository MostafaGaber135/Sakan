import { describe, expect, it } from 'vitest';
import { addResidentSchema } from '@/lib/validators/resident';

const baseForm = { unitId: 'unit-1', userId: 'user-1', type: 'OWNER' };

describe('addResidentSchema', () => {
  it('treats a missing checkbox as not representative', () => {
    const result = addResidentSchema.parse(baseForm);

    expect(result.isRepresentative).toBe(false);
  });

  it('treats a checked checkbox as representative', () => {
    const result = addResidentSchema.parse({ ...baseForm, isRepresentative: 'on' });

    expect(result.isRepresentative).toBe(true);
  });
});