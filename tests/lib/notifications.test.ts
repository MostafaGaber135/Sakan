import { describe, expect, it } from 'vitest';
import {
  notificationHref,
  notificationRecipients,
  notificationTitle,
  type RequestAudience,
} from '@/lib/notifications';

const audience: RequestAudience = {
  creatorId: 'resident',
  assigneeId: 'staff',
  overseerIds: ['admin', 'staff'],
};

describe('notificationRecipients', () => {
  it('tells overseers about a new request, but not the reporter', () => {
    expect(notificationRecipients('MAINTENANCE_REPORTED', audience, 'resident')).toEqual([
      'admin',
      'staff',
    ]);
    expect(notificationRecipients('MAINTENANCE_REPORTED', audience, 'admin')).toEqual(['staff']);
  });

  it('tells only the assignee about an assignment', () => {
    expect(notificationRecipients('MAINTENANCE_ASSIGNED', audience, 'admin')).toEqual(['staff']);
    expect(notificationRecipients('MAINTENANCE_ASSIGNED', audience, 'staff')).toEqual([]);
  });

  it('tells the reporter and the assignee about status changes and comments', () => {
    expect(notificationRecipients('MAINTENANCE_STATUS', audience, 'admin')).toEqual([
      'resident',
      'staff',
    ]);
    expect(notificationRecipients('MAINTENANCE_COMMENT', audience, 'resident')).toEqual(['staff']);
  });

  it('skips a missing assignee and never repeats a person', () => {
    const selfAssigned = { creatorId: 'staff', assigneeId: 'staff', overseerIds: [] };
    expect(notificationRecipients('MAINTENANCE_COMMENT', selfAssigned, 'admin')).toEqual(['staff']);
    const unassigned = { ...audience, assigneeId: null };
    expect(notificationRecipients('MAINTENANCE_STATUS', unassigned, 'admin')).toEqual(['resident']);
  });
});

describe('notificationTitle', () => {
  const context = { actorName: 'Ahmed Samir', requestTitle: 'Leak in the lobby' };

  it('reads as a sentence for every event', () => {
    expect(notificationTitle({ type: 'MAINTENANCE_REPORTED' }, context)).toBe(
      'Ahmed Samir reported “Leak in the lobby”',
    );
    expect(notificationTitle({ type: 'MAINTENANCE_ASSIGNED' }, context)).toBe(
      'Ahmed Samir assigned “Leak in the lobby” to you',
    );
    expect(notificationTitle({ type: 'MAINTENANCE_STATUS', status: 'RESOLVED' }, context)).toBe(
      'Ahmed Samir moved “Leak in the lobby” to Resolved',
    );
    expect(notificationTitle({ type: 'MAINTENANCE_COMMENT' }, context)).toBe(
      'Ahmed Samir commented on “Leak in the lobby”',
    );
  });
});

describe('notificationHref', () => {
  it('opens the request it is about', () => {
    expect(notificationHref({ workspaceId: 'ws', requestId: 'req' })).toBe(
      '/workspaces/ws/maintenance/req',
    );
  });
});
