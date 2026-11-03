import { describe, expect, it } from 'vitest';
import {
  attentionSummary,
  emptyListTitle,
  isFiltered,
  parseMaintenanceListQuery,
  REQUESTS_PAGE_SIZE,
  requestStage,
  shapeRequestList,
  type ListedRequest,
} from '@/lib/maintenance-list';

const ME = 'user-me';
const OTHER = 'user-other';

function request(overrides: Partial<ListedRequest> & { title: string }): ListedRequest {
  return {
    status: 'OPEN',
    priority: 'NORMAL',
    unitNumber: null,
    assignedToId: null,
    updatedAt: new Date('2026-10-30T10:00:00Z'),
    ...overrides,
  };
}

const REQUESTS: ListedRequest[] = [
  request({
    title: 'Garbage chute door',
    assignedToId: OTHER,
    updatedAt: new Date('2026-10-31T06:20:00Z'),
  }),
  request({
    title: 'Elevator stops',
    priority: 'URGENT',
    updatedAt: new Date('2026-10-30T16:45:00Z'),
  }),
  request({
    title: 'Bathroom ceiling leak',
    status: 'IN_PROGRESS',
    priority: 'URGENT',
    unitNumber: 'A-301',
    assignedToId: ME,
    updatedAt: new Date('2026-10-30T08:05:00Z'),
  }),
  request({
    title: 'Kitchen sink drain',
    status: 'CLOSED',
    unitNumber: 'B-202',
    assignedToId: ME,
    updatedAt: new Date('2026-10-21T11:15:00Z'),
  }),
  request({
    title: 'Parking gate remote',
    status: 'CANCELLED',
    priority: 'LOW',
    unitNumber: 'A-102',
    updatedAt: new Date('2026-10-18T08:02:00Z'),
  }),
];

const titles = (rows: ListedRequest[]) => rows.map((row) => row.title);

describe('requestStage', () => {
  it('shows an open request with an assignee as assigned', () => {
    expect(requestStage({ status: 'OPEN', assignedToId: null })).toBe('OPEN');
    expect(requestStage({ status: 'OPEN', assignedToId: ME })).toBe('ASSIGNED');
    expect(requestStage({ status: 'IN_PROGRESS', assignedToId: ME })).toBe('IN_PROGRESS');
  });
});

describe('parseMaintenanceListQuery', () => {
  it('falls back to safe defaults for unknown values', () => {
    expect(
      parseMaintenanceListQuery({ status: 'BROKEN', location: 'roof', priority: 'x', dir: 'up' }),
    ).toEqual({
      search: '',
      stage: 'ALL',
      location: 'all',
      priority: 'ALL',
      assignee: 'all',
      direction: 'desc',
      showAll: false,
    });
  });

  it('uses the default assignee only when none is chosen', () => {
    expect(parseMaintenanceListQuery({}, 'me').assignee).toBe('me');
    expect(parseMaintenanceListQuery({ assignee: 'all' }, 'me').assignee).toBe('all');
  });
});

describe('shapeRequestList', () => {
  const query = parseMaintenanceListQuery({});

  it('lists the most recently updated first and counts every stage', () => {
    const result = shapeRequestList(REQUESTS, query, ME);

    expect(titles(result.visible)[0]).toBe('Garbage chute door');
    expect(titles(result.visible).at(-1)).toBe('Parking gate remote');
    expect(result.stageCounts).toEqual({
      ALL: 5,
      OPEN: 1,
      ASSIGNED: 1,
      IN_PROGRESS: 1,
      RESOLVED: 0,
      CLOSED: 1,
      CANCELLED: 1,
    });
    expect(result.activeCount).toBe(3);
  });

  it('filters by stage without changing the stage counts', () => {
    const result = shapeRequestList(REQUESTS, { ...query, stage: 'ASSIGNED' }, ME);

    expect(titles(result.visible)).toEqual(['Garbage chute door']);
    expect(result.stageCounts.ALL).toBe(5);
  });

  it('narrows by location, priority and search together', () => {
    const units = shapeRequestList(REQUESTS, { ...query, location: 'units' }, ME);
    const urgentCommon = shapeRequestList(
      REQUESTS,
      { ...query, location: 'common', priority: 'URGENT' },
      ME,
    );
    const byUnit = shapeRequestList(REQUESTS, { ...query, search: 'b-202' }, ME);

    expect(units.stageCounts.ALL).toBe(3);
    expect(titles(urgentCommon.visible)).toEqual(['Elevator stops']);
    expect(titles(byUnit.visible)).toEqual(['Kitchen sink drain']);
  });

  it('matches the assignee as me, a person or nobody', () => {
    expect(titles(shapeRequestList(REQUESTS, { ...query, assignee: 'me' }, ME).visible)).toEqual([
      'Bathroom ceiling leak',
      'Kitchen sink drain',
    ]);
    expect(titles(shapeRequestList(REQUESTS, { ...query, assignee: OTHER }, ME).visible)).toEqual([
      'Garbage chute door',
    ]);
    expect(titles(shapeRequestList(REQUESTS, { ...query, assignee: 'none' }, ME).visible)).toEqual([
      'Elevator stops',
      'Parking gate remote',
    ]);
  });

  it('sorts oldest first when asked', () => {
    const result = shapeRequestList(REQUESTS, { ...query, direction: 'asc' }, ME);
    expect(titles(result.visible)[0]).toBe('Parking gate remote');
  });

  it('shows one page unless all are asked for', () => {
    const many = Array.from({ length: REQUESTS_PAGE_SIZE + 3 }, (_, index) =>
      request({ title: `Request ${index}` }),
    );

    expect(shapeRequestList(many, query, ME).visible).toHaveLength(REQUESTS_PAGE_SIZE);
    expect(shapeRequestList(many, { ...query, showAll: true }, ME).visible).toHaveLength(
      REQUESTS_PAGE_SIZE + 3,
    );
    expect(shapeRequestList(many, query, ME).total).toBe(REQUESTS_PAGE_SIZE + 3);
  });
});

describe('attentionSummary', () => {
  it('counts active requests and the urgent ones among them', () => {
    expect(attentionSummary(REQUESTS)).toBe('3 need attention · 2 urgent');
    expect(attentionSummary([REQUESTS[0]])).toBe('1 need attention');
    expect(attentionSummary([REQUESTS[3]])).toBe('Nothing needs attention');
  });
});

describe('emptyListTitle', () => {
  it('names the filters that left the list empty', () => {
    expect(
      emptyListTitle(parseMaintenanceListQuery({ priority: 'URGENT', location: 'common' })),
    ).toBe('No urgent requests in common areas');
    expect(emptyListTitle(parseMaintenanceListQuery({ status: 'IN_PROGRESS' }))).toBe(
      'No in-progress requests',
    );
    expect(emptyListTitle(parseMaintenanceListQuery({ q: 'boiler', priority: 'LOW' }))).toBe(
      'No requests match "boiler"',
    );
  });
});

describe('isFiltered', () => {
  it('ignores the default assignee', () => {
    expect(isFiltered(parseMaintenanceListQuery({}, 'me'), 'me')).toBe(false);
    expect(isFiltered(parseMaintenanceListQuery({ priority: 'LOW' }), 'all')).toBe(true);
  });
});
