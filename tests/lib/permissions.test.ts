import { describe, expect, it } from 'vitest';
import { can } from '@/lib/permissions';

describe('can', () => {
  it('lets an admin invite members', () => {
    expect(can('ADMIN', 'members:invite')).toBe(true);
  });

  it.each(['TREASURER', 'STAFF', 'RESIDENT'] as const)('does not let %s invite members', (role) => {
    expect(can(role, 'members:invite')).toBe(false);
  });

  it.each(['TREASURER', 'STAFF', 'RESIDENT'] as const)('does not let %s remove members', (role) => {
    expect(can(role, 'members:remove')).toBe(false);
  });

  it.each(['TREASURER', 'STAFF', 'RESIDENT'] as const)(
    'does not let %s see the activity log',
    (role) => {
      expect(can(role, 'audit:view')).toBe(false);
    },
  );

  it('lets an admin see the activity log', () => {
    expect(can('ADMIN', 'audit:view')).toBe(true);
  });
});
