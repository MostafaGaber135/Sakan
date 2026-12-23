import { PageReveal } from '@/components/motion/page-reveal';
import { Plus, Wrench } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { getAvatarUrl } from '@/server/services/profile';
import { listAssignees, listMaintenanceRequests } from '@/server/services/maintenance';
import { listUnitLabels, listUnits } from '@/server/services/unit';
import { listUserUnits } from '@/server/services/resident';
import { can } from '@/lib/permissions';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary } from '@/server/i18n';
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
import { shortPlaceName } from '@/lib/text';
import { ButtonLink } from '@/components/ui/button';
import { HeaderAction } from '@/components/ui/header-action';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { SearchInput } from '@/components/ui/input';
import { LinkSelect } from '@/components/ui/link-select';
import { PageHeader } from '@/components/ui/page-header';
import { FilterChips, SegmentedControl } from '@/components/ui/tabs';
import { Pagination } from '@/components/ui/pagination';
import { PAGE_PARAM } from '@/lib/pagination';
import { MobileHeader } from '@/components/shell/mobile-header';
import { AssignRequestDialog } from '@/components/maintenance/assign-request-dialog';
import { ReportProblemDialog } from '@/components/maintenance/report-problem-dialog';
import { ASSIGN_DIALOG, ASSIGN_REQUEST_PARAM, DIALOG_PARAM, REPORT_DIALOG } from '@/lib/dialogs';
import {
  RequestsList,
  RequestsTable,
  type RequestRow,
} from '@/components/maintenance/requests-table';

const FILTER_KEYS = ['status', 'location', 'priority', 'assignee', 'dir'] as const;
const MOBILE_STAGES = ['RESOLVED', 'CLOSED', 'CANCELLED'] as const;
const PRIORITY_VALUES = ['ALL', 'URGENT', 'NORMAL', 'LOW'] as const;

type Text = Dictionary['maintenance'];

function priorityOptions(dictionary: Dictionary) {
  return PRIORITY_VALUES.map((value) => ({
    value,
    label:
      value === 'ALL' ? dictionary.maintenance.anyPriority : dictionary.labels.priorities[value],
  }));
}

type Request = Awaited<ReturnType<typeof listMaintenanceRequests>>[number];
type Link = (changes: Record<string, string | null>) => string;

function toRow(
  workspaceId: string,
  request: Request,
  unitLabels: ReadonlyMap<string, string>,
): RequestRow {
  return {
    id: request.id,
    href: maintenanceRequestPath(workspaceId, request.id),
    title: request.title,
    status: request.status,
    stage: requestStage(request),
    priority: request.priority,
    unitNumber: request.unit ? (unitLabels.get(request.unit.id) ?? request.unit.number) : null,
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
  text: Text,
) {
  const choices = [
    { value: ANY_ASSIGNEE, label: text.anyAssignee },
    ...(assignees.some((person) => person.id === viewerId)
      ? [{ value: ASSIGNED_TO_ME, label: text.assignedToMe }]
      : []),
    ...assignees
      .filter((person) => person.id !== viewerId)
      .map((person) => ({ value: person.id, label: person.name })),
    { value: UNASSIGNED, label: text.unassigned },
  ];
  return choices.map((choice) => ({
    ...choice,
    href: link({
      assignee: choice.value === defaultAssignee ? null : choice.value,
      [PAGE_PARAM]: null,
    }),
  }));
}

function unitsLabel(seesAllUnits: boolean, ownUnitCount: number, text: Text) {
  if (seesAllUnits) {
    return text.units;
  }
  return ownUnitCount === 1 ? text.myUnit : text.myUnits;
}

function locationItems(query: MaintenanceListQuery, link: Link, unitsText: string, text: Text) {
  return [
    { value: 'all', label: text.everywhere },
    { value: 'units', label: unitsText },
    { value: 'common', label: text.commonArea },
  ].map((option) => ({
    href: link({ location: option.value === 'all' ? null : option.value, [PAGE_PARAM]: null }),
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

  const [requests, units, unitLabels, assignees, dictionary] = await Promise.all([
    listMaintenanceRequests(workspaceId, { userId: viewerId, role: membership.role }),
    seesAllUnits ? listUnits(workspaceId) : listUserUnits(workspaceId, viewerId),
    listUnitLabels(workspaceId),
    seesAllUnits ? listAssignees(workspaceId) : Promise.resolve([]),
    getDictionary(),
  ]);
  const text = dictionary.maintenance;
  const stageLabels = dictionary.labels.requestStages;

  const rows = requests.map((request) => toRow(workspaceId, request, unitLabels));
  const query = parseMaintenanceListQuery(search, defaultAssignee);
  const list = shapeRequestList(rows, query, viewerId);
  const myRows =
    defaultAssignee === ASSIGNED_TO_ME ? rows.filter((row) => row.assignedToId === viewerId) : rows;
  const basePath = workspacePath(workspaceId, 'maintenance');
  const link: Link = (changes) => withParams(basePath, search, changes);
  const reportHref = link({ [DIALOG_PARAM]: REPORT_DIALOG });
  const title = query.assignee === ASSIGNED_TO_ME ? text.assignedToMe : text.title;
  const filtered = isFiltered(query, defaultAssignee);
  const pageHref = (number: number) => link({ [PAGE_PARAM]: String(number) });

  const reportButton = (
    <ButtonLink href={reportHref} variant="primary" icon={Plus} scroll={false}>
      {text.report}
    </ButtonLink>
  );

  return (
    <PageReveal>
      <MobileHeader
        title={text.mobileTitle}
        action={
          <HeaderAction href={reportHref} icon={Plus} scroll={false}>
            {text.report}
          </HeaderAction>
        }
      />
      <div className="hidden md:block">
        <PageHeader
          title={title}
          description={attentionSummary(myRows, text.summary)}
          actions={reportButton}
        />
      </div>
      <ReportProblemDialog
        workspaceId={workspaceId}
        units={units.map((unit) => ({
          id: unit.id,
          label: unitLabels.get(unit.id) ?? unit.number,
        }))}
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
            label={text.status}
            items={['ALL' as const, ...REQUEST_STAGES].map((stage) => ({
              href: link({ status: stage === 'ALL' ? null : stage, [PAGE_PARAM]: null }),
              label: stage === 'ALL' ? text.all : stageLabels[stage],
              count: list.stageCounts[stage],
              active: query.stage === stage,
            }))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label={text.location}
            items={locationItems(query, link, unitsLabel(seesAllUnits, units.length, text), text)}
          />
          <LinkSelect
            label={text.priority}
            value={query.priority}
            className="hidden w-42.5 md:block"
            options={priorityOptions(dictionary).map((option) => ({
              ...option,
              href: link({
                priority: option.value === 'ALL' ? null : option.value,
                [PAGE_PARAM]: null,
              }),
            }))}
          />
          {seesAllUnits && (
            <LinkSelect
              label={text.assignedStaff}
              value={query.assignee}
              className="hidden w-50 md:block"
              options={assigneeOptions(assignees, viewerId, defaultAssignee, link, text)}
            />
          )}
          <form action={basePath} className="w-full md:ms-auto md:w-60">
            <KeptFilters search={search} />
            <SearchInput
              name="q"
              defaultValue={query.search}
              placeholder={text.searchPlaceholder}
              aria-label={text.searchPlaceholder}
            />
          </form>
        </div>
        <div className="md:hidden">
          <FilterChips
            label={text.status}
            layoutKey="status-phone"
            items={[
              {
                href: link({ status: null, [PAGE_PARAM]: null }),
                label: text.active,
                count: list.activeCount,
                active: query.stage === 'ALL',
              },
              ...MOBILE_STAGES.map((stage) => ({
                href: link({ status: stage, [PAGE_PARAM]: null }),
                label: stageLabels[stage],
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
            title={filtered ? emptyListTitle(query, text.empty) : text.noOpenTitle}
            body={filtered ? text.filteredBody : text.allWorking(shortPlaceName(workspace.name))}
            // Reporting is already in the page header, and in the floating button on phones.
            action={filtered && <ButtonLink href={basePath}>{text.clearFilters}</ButtonLink>}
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
              footer={<Pagination page={list.page} hrefFor={pageHref} noun={text.noun} />}
            />
          </div>
          <RequestsList rows={list.visible} groupEarlier={query.stage === 'ALL'} />
          <Pagination page={list.page} hrefFor={pageHref} noun={text.noun} placement="list" />
          {seesAllUnits && <p className="text-sm text-text-3">{text.residentsSee}</p>}
        </>
      )}
    </PageReveal>
  );
}
