import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoDateTime } from '@/lib/format';
import { requestStage, type RequestStage } from '@/lib/maintenance-list';

export const ASSIGNMENT_NOTE_PREFIX = 'Assigned to ';

export type TimelineState = 'done' | 'current' | 'todo' | 'cancelled';
export type RequestTimelineStep = { label: string; meta?: string; state: TimelineState };

export type HistoryComment = {
  body: string;
  statusTo: MaintenanceStatus | null;
  createdAt: Date;
  authorName: string;
};

export type RequestHistory = {
  status: MaintenanceStatus;
  assignedToId: string | null;
  assigneeName: string | null;
  createdByName: string;
  createdAt: Date;
  updatedAt: Date;
  comments: HistoryComment[];
};

const PROGRESS_STEPS: { stage: RequestStage; label: string }[] = [
  { stage: 'OPEN', label: 'Opened' },
  { stage: 'ASSIGNED', label: 'Assigned' },
  { stage: 'IN_PROGRESS', label: 'In progress' },
  { stage: 'RESOLVED', label: 'Resolved' },
  { stage: 'CLOSED', label: 'Closed' },
];

const NEXT_STEP_NOTES: Partial<Record<RequestStage, string>> = {
  OPEN: 'Next: assign to staff, start work, or cancel.',
  ASSIGNED: 'Next: start work or cancel.',
  IN_PROGRESS: 'Next: mark resolved when the fix is done.',
  RESOLVED: 'Next: close once the resident confirms, or reopen.',
};

export function assignmentNote(assigneeName: string) {
  return `${ASSIGNMENT_NOTE_PREFIX}${assigneeName}`;
}

export function defaultStatusNote(status: MaintenanceStatus) {
  return `Status changed to ${status}`;
}

export function isAssignmentNote(comment: Pick<HistoryComment, 'body' | 'statusTo'>) {
  return comment.statusTo === null && comment.body.startsWith(ASSIGNMENT_NOTE_PREFIX);
}

export function statusNote(comment: Pick<HistoryComment, 'body' | 'statusTo'>) {
  if (!comment.statusTo || comment.body === defaultStatusNote(comment.statusTo)) {
    return null;
  }
  return comment.body.trim() || null;
}

function latest(comments: HistoryComment[], matches: (comment: HistoryComment) => boolean) {
  return [...comments].reverse().find(matches);
}

function latestStatusChange(history: RequestHistory, status: MaintenanceStatus) {
  return latest(history.comments, (comment) => comment.statusTo === status);
}

function joinMeta(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(' · ') || undefined;
}

function stepMeta(history: RequestHistory, stage: RequestStage) {
  if (stage === 'OPEN') {
    return joinMeta(history.createdByName, formatCairoDateTime(history.createdAt));
  }
  if (stage === 'ASSIGNED') {
    const assignment = latest(history.comments, isAssignmentNote);
    return joinMeta(history.assigneeName, assignment && formatCairoDateTime(assignment.createdAt));
  }
  const change = latestStatusChange(history, stage);
  return change && formatCairoDateTime(change.createdAt);
}

function cancelledTimeline(history: RequestHistory): RequestTimelineStep[] {
  const cancellation = latestStatusChange(history, 'CANCELLED');
  return [
    { label: 'Opened', meta: stepMeta(history, 'OPEN'), state: 'done' },
    {
      label: 'Cancelled',
      meta: cancellation
        ? joinMeta(
            cancellation.authorName,
            formatCairoDateTime(cancellation.createdAt),
            statusNote(cancellation),
          )
        : undefined,
      state: 'cancelled',
    },
  ];
}

export function requestTimeline(history: RequestHistory): RequestTimelineStep[] {
  if (history.status === 'CANCELLED') {
    return cancelledTimeline(history);
  }
  const current = PROGRESS_STEPS.findIndex((step) => step.stage === requestStage(history));
  const closed = history.status === 'CLOSED';

  return PROGRESS_STEPS.map((step, index) => {
    const reached = index <= current;
    const state: TimelineState =
      index < current || (closed && reached) ? 'done' : index === current ? 'current' : 'todo';
    return { label: step.label, meta: reached ? stepMeta(history, step.stage) : undefined, state };
  });
}

export function nextStepNote(history: Pick<RequestHistory, 'status' | 'assignedToId'>) {
  return NEXT_STEP_NOTES[requestStage(history)] ?? null;
}

export function readOnlyTitle(history: RequestHistory) {
  if (history.status !== 'CLOSED' && history.status !== 'CANCELLED') {
    return null;
  }
  const change = latestStatusChange(history, history.status);
  const when = formatCairoDateTime(change?.createdAt ?? history.updatedAt);
  return history.status === 'CLOSED' ? `Closed on ${when}` : `Cancelled on ${when}`;
}

export type StatusActionLook = 'primary' | 'secondary' | 'ghost';
export type StatusActionChoice = {
  status: MaintenanceStatus;
  label: string;
  variant: StatusActionLook;
};

const STAGE_ACTIONS: Partial<Record<RequestStage, StatusActionChoice[]>> = {
  OPEN: [
    { status: 'CANCELLED', label: 'Cancel request', variant: 'ghost' },
    { status: 'IN_PROGRESS', label: 'Start work', variant: 'primary' },
  ],
  ASSIGNED: [
    { status: 'CANCELLED', label: 'Cancel request', variant: 'ghost' },
    { status: 'IN_PROGRESS', label: 'Start work', variant: 'primary' },
  ],
  IN_PROGRESS: [{ status: 'RESOLVED', label: 'Mark resolved', variant: 'primary' }],
  RESOLVED: [
    { status: 'IN_PROGRESS', label: 'Reopen', variant: 'secondary' },
    { status: 'CLOSED', label: 'Close request', variant: 'primary' },
  ],
};

export function statusActionsFor(
  request: Pick<RequestHistory, 'status' | 'assignedToId'>,
  allowed: readonly MaintenanceStatus[],
) {
  return (STAGE_ACTIONS[requestStage(request)] ?? []).filter((action) =>
    allowed.includes(action.status),
  );
}
