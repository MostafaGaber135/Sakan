import type { MaintenancePriority, MaintenanceStatus } from '@/generated/prisma/client';
import { firstParam, oneOf, type SearchParams, type SortDirection } from '@/lib/search-params';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { en } from '@/lib/i18n/dictionaries/en';

export const REQUEST_STAGES = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'CANCELLED',
] as const;

export type RequestStage = (typeof REQUEST_STAGES)[number];

const STAGE_FILTERS = ['ALL', ...REQUEST_STAGES] as const;
const LOCATION_FILTERS = ['all', 'units', 'common'] as const;
const PRIORITY_FILTERS = ['ALL', 'URGENT', 'NORMAL', 'LOW'] as const;
const DIRECTIONS = ['desc', 'asc'] as const;
const ACTIVE_STAGES: readonly RequestStage[] = ['OPEN', 'ASSIGNED', 'IN_PROGRESS'];

export const ANY_ASSIGNEE = 'all';
export const UNASSIGNED = 'none';
export const ASSIGNED_TO_ME = 'me';
export const REQUESTS_PAGE_SIZE = 20;

export type StageFilter = (typeof STAGE_FILTERS)[number];
export type LocationFilter = (typeof LOCATION_FILTERS)[number];
export type PriorityFilter = (typeof PRIORITY_FILTERS)[number];

export type MaintenanceListQuery = {
  search: string;
  stage: StageFilter;
  location: LocationFilter;
  priority: PriorityFilter;
  assignee: string;
  direction: SortDirection;
  page: number;
};

export type ListedRequest = {
  title: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  unitNumber: string | null;
  assignedToId: string | null;
  updatedAt: Date;
};

export function requestStage(request: {
  status: MaintenanceStatus;
  assignedToId: string | null;
}): RequestStage {
  if (request.status === 'OPEN' && request.assignedToId) {
    return 'ASSIGNED';
  }
  return request.status;
}

export function isActiveStage(stage: RequestStage) {
  return ACTIVE_STAGES.includes(stage);
}

export function parseMaintenanceListQuery(
  params: SearchParams,
  defaultAssignee: string = ANY_ASSIGNEE,
): MaintenanceListQuery {
  return {
    search: (firstParam(params, 'q') ?? '').trim(),
    stage: oneOf(firstParam(params, 'status'), STAGE_FILTERS, 'ALL'),
    location: oneOf(firstParam(params, 'location'), LOCATION_FILTERS, 'all'),
    priority: oneOf(firstParam(params, 'priority'), PRIORITY_FILTERS, 'ALL'),
    assignee: firstParam(params, 'assignee') || defaultAssignee,
    direction: oneOf(firstParam(params, 'dir'), DIRECTIONS, 'desc'),
    page: parsePage(firstParam(params, PAGE_PARAM)),
  };
}

function matchesLocation(request: ListedRequest, location: LocationFilter) {
  if (location === 'units') {
    return request.unitNumber !== null;
  }
  return location === 'all' || request.unitNumber === null;
}

function matchesAssignee(request: ListedRequest, assignee: string, actorId: string) {
  if (assignee === ANY_ASSIGNEE) {
    return true;
  }
  if (assignee === UNASSIGNED) {
    return request.assignedToId === null;
  }
  return request.assignedToId === (assignee === ASSIGNED_TO_ME ? actorId : assignee);
}

function matchesSearch(request: ListedRequest, search: string) {
  const needle = search.toLowerCase();
  return (
    request.title.toLowerCase().includes(needle) ||
    (request.unitNumber?.toLowerCase().includes(needle) ?? false)
  );
}

function countByStage(requests: ListedRequest[]) {
  const counts = Object.fromEntries(STAGE_FILTERS.map((stage) => [stage, 0])) as Record<
    StageFilter,
    number
  >;
  for (const request of requests) {
    counts.ALL += 1;
    counts[requestStage(request)] += 1;
  }
  return counts;
}

export function shapeRequestList<Request extends ListedRequest>(
  requests: Request[],
  query: MaintenanceListQuery,
  actorId: string,
) {
  const narrowed = requests.filter(
    (request) =>
      matchesLocation(request, query.location) &&
      (query.priority === 'ALL' || request.priority === query.priority) &&
      matchesAssignee(request, query.assignee, actorId) &&
      (!query.search || matchesSearch(request, query.search)),
  );
  const sign = query.direction === 'asc' ? 1 : -1;
  const filtered = narrowed
    .filter((request) => query.stage === 'ALL' || requestStage(request) === query.stage)
    .sort((a, b) => sign * (a.updatedAt.getTime() - b.updatedAt.getTime()));

  const page = paginate(filtered, query.page, REQUESTS_PAGE_SIZE);
  return {
    visible: page.items,
    total: filtered.length,
    page,
    stageCounts: countByStage(narrowed),
    activeCount: narrowed.filter((request) => isActiveStage(requestStage(request))).length,
  };
}

export function attentionSummary(
  requests: ListedRequest[],
  text: typeof en.maintenance.summary = en.maintenance.summary,
) {
  const active = requests.filter((request) => isActiveStage(requestStage(request)));
  const urgent = active.filter((request) => request.priority === 'URGENT').length;
  if (active.length === 0) {
    return text.nothing;
  }
  return urgent > 0 ? text.activeUrgent(active.length, urgent) : text.active(active.length);
}

export function emptyListTitle(
  query: MaintenanceListQuery,
  text: typeof en.maintenance.empty = en.maintenance.empty,
) {
  if (query.search) {
    return text.matching(query.search);
  }
  const words = [text.priorities[query.priority], text.stages[query.stage]]
    .filter(Boolean)
    .join(' ');
  return text.title(words, text.locations[query.location]);
}

export function isFiltered(query: MaintenanceListQuery, defaultAssignee: string) {
  return (
    query.search !== '' ||
    query.stage !== 'ALL' ||
    query.location !== 'all' ||
    query.priority !== 'ALL' ||
    query.assignee !== defaultAssignee
  );
}
