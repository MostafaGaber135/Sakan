import { describe, expect, it } from 'vitest';
import { canTransition, isFinalStatus, nextStatuses } from '@/lib/maintenance';

describe('canTransition', () => {
  it.each([
    ['OPEN', 'IN_PROGRESS'],
    ['OPEN', 'CANCELLED'],
    ['IN_PROGRESS', 'RESOLVED'],
    ['IN_PROGRESS', 'OPEN'],
    ['RESOLVED', 'CLOSED'],
    ['RESOLVED', 'IN_PROGRESS'],
  ] as const)('allows %s to %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    ['OPEN', 'CLOSED'],
    ['OPEN', 'RESOLVED'],
    ['OPEN', 'OPEN'],
    ['IN_PROGRESS', 'CANCELLED'],
    ['CLOSED', 'OPEN'],
    ['CANCELLED', 'OPEN'],
  ] as const)('refuses %s to %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });
});

describe('nextStatuses', () => {
  it('offers close or reopen for a resolved request', () => {
    expect(nextStatuses('RESOLVED')).toEqual(['CLOSED', 'IN_PROGRESS']);
  });
});

describe('isFinalStatus', () => {
  it.each([
    ['CLOSED', true],
    ['CANCELLED', true],
    ['OPEN', false],
    ['RESOLVED', false],
  ] as const)('treats %s as final: %s', (status, expected) => {
    expect(isFinalStatus(status)).toBe(expected);
  });
});