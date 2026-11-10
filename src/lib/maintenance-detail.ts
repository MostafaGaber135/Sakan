import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoDateTime } from '@/lib/format';
import { requestStage, type RequestStage } from '@/lib/maintenance-list';
import { en } from '@/lib/i18n/dictionaries/en';
import type { Locale } from '@/lib/i18n/locales';

export const ASSIGNMENT_NOTE_PREFIX = 'Assigned to ';

type MaintenanceText = typeof en.maintenance;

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

const PROGRESS_STAGES: RequestStage[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

const DEFAULT_LOCALE: Locale = 'en';

export function assignmentNote(assigneeName: string) {
  return `${ASSIGNMENT_NOTE_PREFIX}${assigneeName}`;
}

/** The assignee named in a stored assignment note, so it can be written in the reader's language. */
export function assigneeOfNote(body: string) {
  return body.startsWith(ASSIGNMENT_NOTE_PREFIX) ? body.slice(ASSIGNMENT_NOTE_PREFIX.length) : null;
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

function stepMeta(history: RequestHistory, stage: RequestStage, locale: Locale) {
  if (stage === 'OPEN') {
    return joinMeta(history.createdByName, formatCairoDateTime(history.createdAt, locale));
  }
  if (stage === 'ASSIGNED') {
    const assignment = latest(history.comments, isAssignmentNote);
    return joinMeta(
      history.assigneeName,
      assignment && formatCairoDateTime(assignment.createdAt, locale),
    );
  }
  const change = latestStatusChange(history, stage);
  return change && formatCairoDateTime(change.createdAt, locale);
}

function cancelledTimeline(
  history: RequestHistory,
  text: MaintenanceText,
  locale: Locale,
): RequestTimelineStep[] {
  const cancellation = latestStatusChange(history, 'CANCELLED');
  return [
    { label: text.timeline.OPEN, meta: stepMeta(history, 'OPEN', locale), state: 'done' },
    {
      label: text.timeline.CANCELLED,
      meta: cancellation
        ? joinMeta(
            cancellation.authorName,
            formatCairoDateTime(cancellation.createdAt, locale),
            statusNote(cancellation),
          )
        : undefined,
      state: 'cancelled',
    },
  ];
}

export function requestTimeline(
  history: RequestHistory,
  text: MaintenanceText = en.maintenance,
  locale: Locale = DEFAULT_LOCALE,
): RequestTimelineStep[] {
  if (history.status === 'CANCELLED') {
    return cancelledTimeline(history, text, locale);
  }
  const current = PROGRESS_STAGES.indexOf(requestStage(history));
  const closed = history.status === 'CLOSED';

  return PROGRESS_STAGES.map((stage, index) => {
    const reached = index <= current;
    const state: TimelineState =
      index < current || (closed && reached) ? 'done' : index === current ? 'current' : 'todo';
    return {
      label: text.timeline[stage],
      meta: reached ? stepMeta(history, stage, locale) : undefined,
      state,
    };
  });
}

export function nextStepNote(
  history: Pick<RequestHistory, 'status' | 'assignedToId'>,
  text: MaintenanceText = en.maintenance,
) {
  return text.nextStep[requestStage(history)] ?? null;
}

export function readOnlyTitle(
  history: RequestHistory,
  text: MaintenanceText = en.maintenance,
  locale: Locale = DEFAULT_LOCALE,
) {
  if (history.status !== 'CLOSED' && history.status !== 'CANCELLED') {
    return null;
  }
  const change = latestStatusChange(history, history.status);
  const when = formatCairoDateTime(change?.createdAt ?? history.updatedAt, locale);
  return history.status === 'CLOSED' ? text.detail.closedOn(when) : text.detail.cancelledOn(when);
}

export type StatusActionLook = 'primary' | 'secondary' | 'ghost';
export type StatusActionChoice = {
  status: MaintenanceStatus;
  label: string;
  variant: StatusActionLook;
};

type ActionKey = keyof MaintenanceText['actions'];
type ActionPlan = { status: MaintenanceStatus; action: ActionKey; variant: StatusActionLook };

const STAGE_ACTIONS: Partial<Record<RequestStage, ActionPlan[]>> = {
  OPEN: [
    { status: 'CANCELLED', action: 'cancel', variant: 'ghost' },
    { status: 'IN_PROGRESS', action: 'start', variant: 'primary' },
  ],
  ASSIGNED: [
    { status: 'CANCELLED', action: 'cancel', variant: 'ghost' },
    { status: 'IN_PROGRESS', action: 'start', variant: 'primary' },
  ],
  IN_PROGRESS: [{ status: 'RESOLVED', action: 'resolve', variant: 'primary' }],
  RESOLVED: [
    { status: 'IN_PROGRESS', action: 'reopen', variant: 'secondary' },
    { status: 'CLOSED', action: 'close', variant: 'primary' },
  ],
};

export function statusActionsFor(
  request: Pick<RequestHistory, 'status' | 'assignedToId'>,
  allowed: readonly MaintenanceStatus[],
  text: MaintenanceText = en.maintenance,
): StatusActionChoice[] {
  return (STAGE_ACTIONS[requestStage(request)] ?? [])
    .filter((plan) => allowed.includes(plan.status))
    .map((plan) => ({
      status: plan.status,
      label: text.actions[plan.action],
      variant: plan.variant,
    }));
}
