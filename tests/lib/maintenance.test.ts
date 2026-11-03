import { describe, expect, it } from 'vitest';
import { canTransition, isFinalStatus, nextStatuses, allowedNextStatuses } from '@/lib/maintenance';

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

describe('allowedNextStatuses', () => {
  const nobody = { isManager: false, isAssignee: false, isRequester: false };
  const requester = { ...nobody, isRequester: true };
  const assignee = { ...nobody, isAssignee: true };
  const manager = { ...nobody, isManager: true };

  it('lets the requester cancel an open request but not start it', () => {
    expect(allowedNextStatuses('OPEN', requester)).toEqual(['CANCELLED']);
  });

  it('lets the assignee start an open request but not cancel it', () => {
    expect(allowedNextStatuses('OPEN', assignee)).toEqual(['IN_PROGRESS']);
  });

  it('lets only the requester close a resolved request', () => {
    expect(allowedNextStatuses('RESOLVED', requester)).toEqual(['CLOSED', 'IN_PROGRESS']);
    expect(allowedNextStatuses('RESOLVED', assignee)).toEqual(['IN_PROGRESS']);
  });

  it('lets the manager make any allowed change', () => {
    expect(allowedNextStatuses('IN_PROGRESS', manager)).toEqual(['RESOLVED', 'OPEN']);
  });

  it('gives nothing to someone unrelated to the request', () => {
    expect(allowedNextStatuses('OPEN', nobody)).toEqual([]);
  });

  it('gives nothing on a closed request, even to the manager', () => {
    expect(allowedNextStatuses('CLOSED', manager)).toEqual([]);
  });
});
