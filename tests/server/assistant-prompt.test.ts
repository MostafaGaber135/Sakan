import { describe, expect, it } from 'vitest';
import { assistantSystem, type AssistantContext } from '@/server/assistant/prompt';

const CONTEXT: AssistantContext = {
  name: 'Laila',
  role: 'RESIDENT',
  workspaceName: 'Nile Tower',
  locale: 'ar',
  now: new Date('2026-11-14T10:00:00Z'),
};

describe('assistantSystem', () => {
  it('caches the same instructions for every person, and puts who is asking after them', () => {
    const [shared, personal] = assistantSystem(CONTEXT);
    const [otherShared] = assistantSystem({
      ...CONTEXT,
      name: 'Mostafa',
      role: 'ADMIN',
      locale: 'en',
    });

    expect(shared.cache_control).toEqual({ type: 'ephemeral' });
    expect(shared.text).toBe(otherShared.text);
    expect(personal.cache_control).toBeUndefined();
    expect(personal.text).toContain('Laila');
    expect(personal.text).toContain('RESIDENT');
    expect(personal.text).toContain('Reply in Arabic');
  });

  it('carries the app guide and keeps Sakai to the building and Sakan', () => {
    const [shared] = assistantSystem(CONTEXT);

    expect(shared.text).toContain('# How Sakan works');
    expect(shared.text).toContain('Add unit · إضافة وحدة');
    expect(shared.text).toContain('You only talk about this building and using Sakan');
  });
});
