import { Plus, Wrench } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getAvatarUrl } from '@/server/services/profile';
import { listAssignees, listMaintenanceRequests } from '@/server/services/maintenance';
import { listUnits } from '@/server/services/unit';
import { listUserUnits } from '@/server/services/resident';
import { can } from '@/lib/permissions';
import { REQUEST_STAGE_LABELS } from '@/lib/labels';
import {
  ANY_ASSIGNEE,
  ASSIGNED_TO_ME,
  attentionSummary,
  emptyListTitle,
  isFiltered,
  parseMaintenanceListQuery,
  REQUEST_STAGES,
  requestStage,
  shapeRequestList,
  UNASSIGNED,
  type MaintenanceListQuery,
} from '@/lib/maintenance-list';
import { maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { firstParam, withParams, type SearchParams } from '@/lib/search-params';
import { pluralize, shortPlaceName } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchInput } from '@/components/ui/input';
import { LinkSelect } from '@/components/ui/link-select';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, SegmentedControl } from '@/components/ui/tabs';
import { TableFooter } from '@/components/ui/table';
import { DIALOG_PARAM } from '@/components/ui/use-url-dialog';
import { MobileHeader } from '@/components/shell/mobile-header';
import {
  ASSIGN_DIALOG,
  ASSIGN_REQUEST_PARAM,
  AssignRequestDialog,
} from '@/components/maintenance/assign-request-dialog';
import { REPORT_DIALOG, ReportProblemDialog } from '@/components/maintenance/report-problem-dialog';
import {
  RequestsList,
  RequestsTable,
  type RequestRow,
} from '@/components/maintenance/requests-table';

const FILTER_KEYS = ['status', 'location', 'priority', 'assignee', 'dir'] as const;
const MOBILE_STAGES = ['RESOLVED', 'CLOSED', 'CANCELLED'] as const;
const PRIORITY_OPTIONS = [
  { value: 'ALL', label: 'Any priority' },
  { value: 'URGENT', label: 'Urgent' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'LOW', label: 'Low' },
] as const;

type Request = Awaited<ReturnType<typeof listMaintenanceRequests>>[number];
type Link = (changes: Record<string, string | null>) => string;

function toRow(workspaceId: string, request: Request): RequestRow {
  return {
    id: request.id,
    href: maintenanceRequestPath(workspaceId, request.id),
    title: request.title,
    status: request.status,
    stage: requestStage(request),
    priority: request.priority,
    unitNumber: request.unit?.number ?? null,
    assignedToId: request.assignedToId,
    assignee: request.assignedTo
      ? { name: request.assignedTo.name, avatarUrl: getAvatarUrl(request.assignedTo) }
      : null,
    updatedAt: request.updatedAt,
    photoCount: request._count.attachments,
    commentCount: request._count.comments,
  };
}

function KeptFilters({ search }: { search: SearchParams }) {
  return FILTER_KEYS.map((key) => {
    const value = firstParam(search, key);
    return value ? <input key={key} type="hidden" name={key} value={value} /> : null;
  });
}

function assigneeOptions(
  assignees: { id: string; name: string }[],
  viewerId: string,
  defaultAssignee: string,
  link: Link,
) {
  const choices = [
    { value: ANY_ASSIGNEE, label: 'Any assignee' },
    ...(assignees.some((person) => person.id === viewerId)
      ? [{ value: ASSIGNED_TO_ME, label: 'Assigned to me' }]
      : []),
    ...assignees
      .filter((person) => person.id !== viewerId)
      .map((person) => ({ value: person.id, label: person.name })),
    { value: UNASSIGNED, label: 'Unassigned' },
  ];
  return choices.map((choice) => ({
    ...choice,
    href: link({ assignee: choice.value === defaultAssignee ? null : choice.value, show: null }),
  }));
}

function unitsLabel(seesAllUnits: boolean, ownUnitCount: number) {
  if (seesAllUnits) {
    return 'Units';
  }
  return ownUnitCount === 1 ? 'My unit' : 'My units';
}

function locationItems(query: MaintenanceListQuery, link: Link, unitsText: string) {
  return [
    { value: 'all', label: 'Everywhere' },
    { value: 'units', label: unitsText },
    { value: 'common', label: 'Common area' },
  ].map((option) => ({
    href: link({ location: option.value === 'all' ? null : option.value, show: null }),
    label: option.label,
    active: query.location === option.value,
  }));
}

export default async function MaintenancePage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/maintenance'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);
  const viewerId = membership.userId;
  const seesAllUnits = can(membership.role, 'maintenance:view-all');
  const canAssign = can(membership.role, 'maintenance:manage');
  const defaultAssignee = membership.role === 'STAFF' ? ASSIGNED_TO_ME : ANY_ASSIGNEE;

  const [requests, units, assignees] = await Promise.all([
    listMaintenanceRequests(workspaceId, { userId: viewerId, role: membership.role }),
    seesAllUnits ? listUnits(workspaceId) : listUserUnits(workspaceId, viewerId),
    seesAllUnits ? listAssignees(workspaceId) : Promise.resolve([]),
  ]);

  const rows = requests.map((request) => toRow(workspaceId, request));
  const query = parseMaintenanceListQuery(search, defaultAssignee);
  const list = shapeRequestList(rows, query, viewerId);
  const myRows =
    defaultAssignee === ASSIGNED_TO_ME ? rows.filter((row) => row.assignedToId === viewerId) : rows;
  const basePath = workspacePath(workspaceId, 'maintenance');
  const link: Link = (changes) => withParams(basePath, search, changes);
  const reportHref = link({ [DIALOG_PARAM]: REPORT_DIALOG });
  const title = query.assignee === ASSIGNED_TO_ME ? 'Assigned to me' : 'Maintenance';
  const filtered = isFiltered(query, defaultAssignee);
  const truncated = list.visible.length < list.total;

  const reportButton = (
    <ButtonLink href={reportHref} variant="primary" icon={Plus} scroll={false}>
      Report a problem
    </ButtonLink>
  );

  return (
    <>
      <MobileHeader title="Requests" />
      <div className="hidden md:block">
        <PageHeader title={title} description={attentionSummary(myRows)} actions={reportButton} />
      </div>
      <ReportProblemDialog
        workspaceId={workspaceId}
        units={units.map((unit) => ({ id: unit.id, label: unit.number }))}
        defaultUnitId={seesAllUnits ? null : (units[0]?.id ?? null)}
      />
      {canAssign && (
        <AssignRequestDialog
          workspaceId={workspaceId}
          assignees={assignees}
          requestTitles={Object.fromEntries(
            rows.filter((row) => row.stage === 'OPEN').map((row) => [row.id, row.title]),
          )}
        />
      )}

      <div className="flex flex-col gap-3">
        <div className="hidden md:block">
          <FilterChips
            label="Status"
            items={['ALL' as const, ...REQUEST_STAGES].map((stage) => ({
              href: link({ status: stage === 'ALL' ? null : stage, show: null }),
              label: stage === 'ALL' ? 'All' : REQUEST_STAGE_LABELS[stage],
              count: list.stageCounts[stage],
              active: query.stage === stage,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Location"
            items={locationItems(query, link, unitsLabel(seesAllUnits, units.length))}
          />
          <LinkSelect
            label="Priority"
            value={query.priority}
            className="hidden w-[170px] md:block"
            options={PRIORITY_OPTIONS.map((option) => ({
              ...option,
              href: link({ priority: option.value === 'ALL' ? null : option.value, show: null }),
            }))}
          />
          {seesAllUnits && (
            <LinkSelect
              label="Assigned staff"
              value={query.assignee}
              className="hidden w-[200px] md:block"
              options={assigneeOptions(assignees, viewerId, defaultAssignee, link)}
            />
          )}
          <form action={basePath} className="w-full md:ms-auto md:w-[240px]">
            <KeptFilters search={search} />
            <SearchInput
              name="q"
              defaultValue={query.search}
              placeholder="Search requests"
              aria-label="Search requests"
            />
          </form>
        </div>
        <div className="md:hidden">
          <FilterChips
            label="Status"
            items={[
              {
                href: link({ status: null, show: null }),
                label: 'Active',
                count: list.activeCount,
                active: query.stage === 'ALL',
              },
              ...MOBILE_STAGES.map((stage) => ({
                href: link({ status: stage, show: null }),
                label: REQUEST_STAGE_LABELS[stage],
                active: query.stage === stage,
              })),
            ]}
          />
        </div>
      </div>

      {list.total === 0 ? (
        <Card className="md:py-6">
          <EmptyState
            icon={Wrench}
            title={filtered ? emptyListTitle(query) : 'No open requests'}
            body={
              filtered
                ? 'Try clearing the filters, or report a problem if something is broken.'
                : `Everything in ${shortPlaceName(workspace.name)} is working. Report a problem when something breaks.`
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {filtered && <ButtonLink href={basePath}>Clear filters</ButtonLink>}
                {reportButton}
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="hidden md:block">
            <RequestsTable
              rows={list.visible}
              direction={query.direction}
              sortHref={link({ dir: query.direction === 'desc' ? 'asc' : null })}
              assignHref={
                canAssign
                  ? (requestId) =>
                      link({ [DIALOG_PARAM]: ASSIGN_DIALOG, [ASSIGN_REQUEST_PARAM]: requestId })
                  : undefined
              }
              footer={
                <TableFooter>
                  <span>
                    {truncated
                      ? `Showing ${list.visible.length} of ${pluralize(list.total, 'request')}`
                      : pluralize(list.total, 'request')}
                  </span>
                  {truncated ? (
                    <ButtonLink href={link({ show: 'all' })} size="sm">
                      Show all
                    </ButtonLink>
                  ) : (
                    seesAllUnits && <span>Residents see their own units and common areas</span>
                  )}
                </TableFooter>
              }
            />
          </div>
          <RequestsList rows={list.visible} groupEarlier={query.stage === 'ALL'} />
          {truncated && (
            <ButtonLink href={link({ show: 'all' })} block className="md:hidden">
              Show all {pluralize(list.total, 'request')}
            </ButtonLink>
          )}
        </>
      )}

      <ButtonLink
        href={reportHref}
        variant="primary"
        icon={Plus}
        scroll={false}
        className="fixed end-4 bottom-20 z-20 shadow-2 md:hidden"
      >
        Report a problem
      </ButtonLink>
    </>
  );
}
