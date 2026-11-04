import { PageReveal } from '@/components/motion/page-reveal';
import { Building2, Plus } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listBuildings } from '@/server/services/building';
import { listUnitBalanceDetails } from '@/server/services/ledger';
import { listMembers } from '@/server/services/member';
import { getUnitResidents } from '@/server/services/resident';
import { getAvatarUrl } from '@/server/services/profile';
import { can } from '@/lib/permissions';
import { cairoToday } from '@/lib/dates';
import { unitStatementPath, workspacePath } from '@/lib/paths';
import { firstParam, nextSort, withParams } from '@/lib/search-params';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { Pagination } from '@/components/ui/pagination';
import { parseUnitListQuery, sortUnits, unitTotals } from '@/lib/units';
import { pluralize } from '@/lib/text';
import { cx } from '@/lib/class-names';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { SegmentedControl, Tabs } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { AddBuildingDialog, UnitDialog } from '@/components/units/unit-dialogs';
import { UnitPanel, type UnitPanelData } from '@/components/units/unit-panel';
import { UnitsList, UnitsTable } from '@/components/units/units-table';
import {
  ADD_BUILDING_DIALOG,
  ADD_UNIT_DIALOG,
  DIALOG_PARAM,
  EDIT_UNIT_DIALOG,
  INVITE_DIALOG,
} from '@/lib/dialogs';

type UnitDetails = Awaited<ReturnType<typeof listUnitBalanceDetails>>[number];

async function loadPanel(
  workspaceId: string,
  unit: UnitDetails | undefined,
  showBalance: boolean,
): Promise<UnitPanelData | null> {
  if (!unit) {
    return null;
  }
  const residents = await getUnitResidents(workspaceId, unit.id);
  const toResidency = (residency: (typeof residents.current)[number]) => ({
    ...residency,
    user: {
      id: residency.user.id,
      name: residency.user.name,
      avatarUrl: getAvatarUrl(residency.user),
    },
  });
  return {
    id: unit.id,
    number: unit.number,
    buildingName: unit.building.name,
    floor: unit.floor,
    areaSqm: unit.areaSqm,
    occupants: unit.occupants,
    balance: showBalance ? unit.balance : null,
    current: residents.current.map(toResidency),
    past: residents.past.map(toResidency),
  };
}

export default async function UnitsPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/units'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { membership } = await requireMember(workspaceId);
  const canManageBuildings = can(membership.role, 'buildings:manage');
  const canManageUnits = can(membership.role, 'units:manage');
  const canManageResidents = can(membership.role, 'residents:manage');
  const showBalances = can(membership.role, 'payments:record');
  const query = parseUnitListQuery(search);

  const [buildings, units, members] = await Promise.all([
    listBuildings(workspaceId),
    listUnitBalanceDetails(workspaceId),
    canManageResidents ? listMembers(workspaceId) : Promise.resolve([]),
  ]);

  const basePath = workspacePath(workspaceId, 'units');
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const inBuilding = query.buildingId
    ? units.filter((unit) => unit.building.id === query.buildingId)
    : units;
  const sorted = sortUnits(inBuilding, query.sort, query.direction);
  const unitPage = paginate(sorted, parsePage(firstParam(search, PAGE_PARAM)));
  const rows = unitPage.items;
  const pageHref = (number: number) => link({ [PAGE_PARAM]: String(number) });
  const selected = units.find((unit) => unit.id === query.selectedUnitId);
  const panel = await loadPanel(workspaceId, selected, showBalances);
  const allTotals = unitTotals(units);
  const residentIds = new Set(panel?.current.map((residency) => residency.user.id));

  const buildingTabs = [
    {
      href: link({ building: null, [PAGE_PARAM]: null }),
      label: 'All buildings',
      count: units.length,
      active: !query.buildingId,
    },
    ...buildings.map((building) => ({
      href: link({ building: building.id, [PAGE_PARAM]: null }),
      label: building.name,
      count: units.filter((unit) => unit.building.id === building.id).length,
      active: query.buildingId === building.id,
    })),
  ];
  const unitHref = (unitId: string) => link({ unit: unitId });

  return (
    <PageReveal>
      <MobileHeader
        title={selected ? selected.number : 'Units'}
        backHref={selected ? link({ unit: null }) : workspacePath(workspaceId)}
        action={
          canManageUnits &&
          !selected && (
            <ButtonLink
              href={link({ [DIALOG_PARAM]: ADD_UNIT_DIALOG })}
              variant="ghost"
              iconOnly
              icon={Plus}
              aria-label="Add unit"
            />
          )
        }
      />
      <div className="hidden md:block">
        <PageHeader
          title="Units"
          description={`${pluralize(buildings.length, 'building')} · ${pluralize(allTotals.count, 'unit')} · ${allTotals.areaSqm.toLocaleString('en-US')} m² · ${pluralize(allTotals.occupants, 'occupant')}`}
          actions={
            <>
              {canManageBuildings && (
                <ButtonLink
                  href={link({ [DIALOG_PARAM]: ADD_BUILDING_DIALOG })}
                  icon={Building2}
                  scroll={false}
                >
                  Add building
                </ButtonLink>
              )}
              {canManageUnits && buildings.length > 0 && (
                <ButtonLink
                  href={link({ [DIALOG_PARAM]: ADD_UNIT_DIALOG })}
                  variant="primary"
                  icon={Plus}
                  scroll={false}
                >
                  Add unit
                </ButtonLink>
              )}
            </>
          }
        />
      </div>
      {canManageBuildings && <AddBuildingDialog workspaceId={workspaceId} />}
      {canManageUnits && buildings.length > 0 && (
        <UnitDialog
          workspaceId={workspaceId}
          buildings={buildings.map(({ id, name }) => ({ id, name }))}
        />
      )}
      {canManageUnits && selected && (
        <UnitDialog
          workspaceId={workspaceId}
          buildings={buildings.map(({ id, name }) => ({ id, name }))}
          unit={{
            id: selected.id,
            buildingId: selected.building.id,
            number: selected.number,
            floor: selected.floor,
            areaSqm: selected.areaSqm,
            occupants: selected.occupants,
          }}
        />
      )}

      {units.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title={buildings.length === 0 ? 'Add your first building' : 'Add your first unit'}
            body="A compound can have several buildings. Units belong to one building."
            action={
              canManageUnits && (
                <ButtonLink
                  href={link({
                    [DIALOG_PARAM]: buildings.length === 0 ? ADD_BUILDING_DIALOG : ADD_UNIT_DIALOG,
                  })}
                  variant="primary"
                  size="sm"
                  icon={Plus}
                >
                  {buildings.length === 0 ? 'Add building' : 'Add unit'}
                </ButtonLink>
              )
            }
          />
        </Card>
      ) : (
        <>
          <div className={selected ? 'hidden md:block' : undefined}>
            <div className="hidden md:block">
              <Tabs label="Buildings" items={buildingTabs} />
            </div>
            <div className="md:hidden">
              <SegmentedControl label="Buildings" items={buildingTabs} />
            </div>
          </div>
          <div
            className={cx('grid items-start gap-6', panel && 'lg:grid-cols-[minmax(0,1fr)_360px]')}
          >
            <div className={selected ? 'hidden md:block' : undefined}>
              <div className="hidden md:block">
                <UnitsTable
                  rows={rows}
                  selectedUnitId={query.selectedUnitId}
                  showBalances={showBalances}
                  unitHref={unitHref}
                  sort={{ column: query.sort, direction: query.direction }}
                  sortHref={(column) => {
                    const next = nextSort(column, { sort: query.sort, direction: query.direction });
                    return link({ sort: next.sort, dir: next.direction });
                  }}
                  totals={unitTotals(sorted)}
                />
              </div>
              <Pagination
                page={unitPage}
                hrefFor={pageHref}
                noun="units"
                className="border-t-0 px-0"
              />
              <UnitsList rows={rows} showBalances={showBalances} unitHref={unitHref} />
            </div>
            {panel && (
              <UnitPanel
                workspaceId={workspaceId}
                unit={panel}
                canManage={canManageResidents}
                candidates={members
                  .filter((member) => !residentIds.has(member.userId))
                  .map((member) => ({ userId: member.userId, name: member.user.name }))}
                closeHref={link({ unit: null })}
                editHref={link({ [DIALOG_PARAM]: EDIT_UNIT_DIALOG })}
                statementHref={showBalances ? unitStatementPath(workspaceId, panel.id) : null}
                inviteHref={withParams(
                  workspacePath(workspaceId, 'members'),
                  {},
                  { [DIALOG_PARAM]: INVITE_DIALOG },
                )}
                today={cairoToday()}
              />
            )}
          </div>
        </>
      )}
    </PageReveal>
  );
}
