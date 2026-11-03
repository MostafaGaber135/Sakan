import { describe, expect, it } from 'vitest';
import {
  assignmentNote,
  defaultStatusNote,
  isAssignmentNote,
  nextStepNote,
  readOnlyTitle,
  requestTimeline,
  statusActionsFor,
  statusNote,
  type HistoryComment,
  type RequestHistory,
} from '@/lib/maintenance-detail';

const OPENED = new Date('2026-10-29T18:14:00Z');
const ASSIGNED = new Date('2026-10-29T18:40:00Z');
const STARTED = new Date('2026-10-30T08:05:00Z');
const RESOLVED = new Date('2026-10-31T16:30:00Z');
const CLOSED = new Date('2026-10-31T19:02:00Z');

function comment(overrides: Partial<HistoryComment> & { createdAt: Date }): HistoryComment {
  return { body: 'Note', statusTo: null, authorName: 'Mostafa Gaber', ...overrides };
}

const assignment = comment({ body: assignmentNote('Ahmed Samir'), createdAt: ASSIGNED });
const started = comment({
  body: 'Started work.',
  statusTo: 'IN_PROGRESS',
  authorName: 'Ahmed Samir',
  createdAt: STARTED,
});

function history(overrides: Partial<RequestHistory>): RequestHistory {
  return {
    status: 'OPEN',
    assignedToId: null,
    assigneeName: null,
    createdByName: 'Mostafa Gaber',
    createdAt: OPENED,
    updatedAt: OPENED,
    comments: [],
    ...overrides,
  };
}

const inProgress = history({
  status: 'IN_PROGRESS',
  assignedToId: 'ahmed',
  assigneeName: 'Ahmed Samir',
  comments: [assignment, started],
});

describe('comment kinds', () => {
  it('tells assignment notes and status notes apart from people comments', () => {
    expect(isAssignmentNote(assignment)).toBe(true);
    expect(isAssignmentNote(started)).toBe(false);
    expect(statusNote(started)).toBe('Started work.');
    expect(statusNote({ body: defaultStatusNote('RESOLVED'), statusTo: 'RESOLVED' })).toBeNull();
    expect(statusNote({ body: 'Thanks', statusTo: null })).toBeNull();
  });
});

describe('requestTimeline', () => {
  it('marks the steps before the current one done and dates each reached step', () => {
    expect(requestTimeline(inProgress)).toEqual([
      { label: 'Opened', meta: 'Mostafa Gaber · 29 Oct 2026, 9:14 PM', state: 'done' },
      { label: 'Assigned', meta: 'Ahmed Samir · 29 Oct 2026, 9:40 PM', state: 'done' },
      { label: 'In progress', meta: '30 Oct 2026, 10:05 AM', state: 'current' },
      { label: 'Resolved', meta: undefined, state: 'todo' },
      { label: 'Closed', meta: undefined, state: 'todo' },
    ]);
  });

  it('shows an open request with an assignee at the assigned step', () => {
    const steps = requestTimeline(
      history({ assignedToId: 'ahmed', assigneeName: 'Ahmed Samir', comments: [assignment] }),
    );
    expect(steps.map((step) => step.state)).toEqual(['done', 'current', 'todo', 'todo', 'todo']);
  });

  it('marks every step done once the request is closed', () => {
    const steps = requestTimeline({
      ...inProgress,
      status: 'CLOSED',
      comments: [
        ...inProgress.comments,
        comment({ body: defaultStatusNote('RESOLVED'), statusTo: 'RESOLVED', createdAt: RESOLVED }),
        comment({ body: defaultStatusNote('CLOSED'), statusTo: 'CLOSED', createdAt: CLOSED }),
      ],
    });

    expect(steps.every((step) => step.state === 'done')).toBe(true);
    expect(steps.at(-1)?.meta).toBe('31 Oct 2026, 9:02 PM');
  });

  it('uses the latest change after a request is reopened', () => {
    const reopened = comment({ statusTo: 'IN_PROGRESS', body: 'Leak is back.', createdAt: CLOSED });
    const steps = requestTimeline({ ...inProgress, comments: [...inProgress.comments, reopened] });

    expect(steps[2].meta).toBe('31 Oct 2026, 9:02 PM');
  });

  it('shows a cancelled request as opened then cancelled with the reason', () => {
    const steps = requestTimeline(
      history({
        status: 'CANCELLED',
        comments: [
          comment({ statusTo: 'CANCELLED', body: 'fixed by the neighbour', createdAt: STARTED }),
        ],
      }),
    );

    expect(steps).toEqual([
      { label: 'Opened', meta: 'Mostafa Gaber · 29 Oct 2026, 9:14 PM', state: 'done' },
      {
        label: 'Cancelled',
        meta: 'Mostafa Gaber · 30 Oct 2026, 10:05 AM · fixed by the neighbour',
        state: 'cancelled',
      },
    ]);
  });
});

describe('nextStepNote and readOnlyTitle', () => {
  it('says what comes next while the request is active', () => {
    expect(nextStepNote(inProgress)).toBe('Next: mark resolved when the fix is done.');
    expect(nextStepNote({ status: 'CLOSED', assignedToId: null })).toBeNull();
  });

  it('dates the read-only state from the closing change', () => {
    expect(readOnlyTitle(inProgress)).toBeNull();
    expect(
      readOnlyTitle(
        history({
          status: 'CLOSED',
          comments: [comment({ statusTo: 'CLOSED', body: '', createdAt: CLOSED })],
        }),
      ),
    ).toBe('Closed on 31 Oct 2026, 9:02 PM');
    expect(readOnlyTitle(history({ status: 'CANCELLED', updatedAt: STARTED }))).toBe(
      'Cancelled on 30 Oct 2026, 10:05 AM',
    );
  });
});

describe('statusActionsFor', () => {
  it('offers the design buttons for the stage, limited to what the viewer may do', () => {
    expect(
      statusActionsFor({ status: 'OPEN', assignedToId: null }, ['IN_PROGRESS', 'CANCELLED']).map(
        (action) => action.label,
      ),
    ).toEqual(['Cancel request', 'Start work']);
    expect(
      statusActionsFor({ status: 'RESOLVED', assignedToId: 'ahmed' }, ['IN_PROGRESS']).map(
        (action) => action.label,
      ),
    ).toEqual(['Reopen']);
    expect(statusActionsFor({ status: 'CLOSED', assignedToId: 'ahmed' }, [])).toEqual([]);
  });
});
