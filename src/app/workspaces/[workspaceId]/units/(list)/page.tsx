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
import { getDictionary } from '@/server/i18n';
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
import { unitLabels } from '@/lib/unit-label';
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

  const [buildings, units, members, dictionary] = await Promise.all([
    listBuildings(workspaceId),
    listUnitBalanceDetails(workspaceId),
    canManageResidents ? listMembers(workspaceId) : Promise.resolve([]),
    getDictionary(),
  ]);
  const text = dictionary.units;

  const basePath = workspacePath(workspaceId, 'units');
  const link = (changes: Record<string, string | null>) => withParams(basePath, search, changes);
  const inBuilding = query.buildingId
    ? units.filter((unit) => unit.building.id === query.buildingId)
    : units;
  const sorted = sortUnits(inBuilding, query.sort, query.direction);
  const unitPage = paginate(sorted, parsePage(firstParam(search, PAGE_PARAM)));
  const rows = unitPage.items;
  // Named against every unit shown under this tab, on every page, so two "101"s are told apart;
  // a single building's tab never repeats its own name.
  const labels = unitLabels(inBuilding);
  const pageHref = (number: number) => link({ [PAGE_PARAM]: String(number) });
  const selected = units.find((unit) => unit.id === query.selectedUnitId);
  const panel = await loadPanel(workspaceId, selected, showBalances);
  const allTotals = unitTotals(units);
  const residentIds = new Set(panel?.current.map((residency) => residency.user.id));

  const buildingTabs = [
    {
      href: link({ building: null, [PAGE_PARAM]: null }),
      label: text.allBuildings,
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
        title={selected ? selected.number : text.title}
        backHref={selected ? link({ unit: null }) : workspacePath(workspaceId)}
        action={
          canManageUnits &&
          !selected && (
            <ButtonLink
              href={link({ [DIALOG_PARAM]: ADD_UNIT_DIALOG })}
              variant="ghost"
              iconOnly
              icon={Plus}
              aria-label={text.addUnit}
            />
          )
        }
      />
      <div className="hidden md:block">
        <PageHeader
          title={text.title}
          description={text.summary(
            buildings.length,
            allTotals.count,
            allTotals.areaSqm.toLocaleString('en-US'),
            allTotals.occupants,
          )}
          actions={
            <>
              {canManageBuildings && (
                <ButtonLink
                  href={link({ [DIALOG_PARAM]: ADD_BUILDING_DIALOG })}
                  icon={Building2}
                  scroll={false}
                >
                  {text.addBuilding}
                </ButtonLink>
              )}
              {canManageUnits && buildings.length > 0 && (
                <ButtonLink
                  href={link({ [DIALOG_PARAM]: ADD_UNIT_DIALOG })}
                  variant="primary"
                  icon={Plus}
                  scroll={false}
                >
                  {text.addUnit}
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
            title={buildings.length === 0 ? text.firstBuilding : text.firstUnit}
            body={text.emptyBody}
            action={
              // On a computer the page header already has this button; phones only get a "+".
              canManageUnits && (
                <span className="md:hidden">
                  <ButtonLink
                    href={link({
                      [DIALOG_PARAM]:
                        buildings.length === 0 ? ADD_BUILDING_DIALOG : ADD_UNIT_DIALOG,
                    })}
                    variant="primary"
                    size="sm"
                    icon={Plus}
                  >
                    {buildings.length === 0 ? text.addBuilding : text.addUnit}
                  </ButtonLink>
                </span>
              )
            }
          />
        </Card>
      ) : (
        <>
          <div className={selected ? 'hidden md:block' : undefined}>
            <div className="hidden md:block">
              <Tabs label={text.buildingsLabel} items={buildingTabs} />
            </div>
            <div className="md:hidden">
              <SegmentedControl label={text.buildingsLabel} items={buildingTabs} />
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
                  compact={Boolean(panel)}
                  labels={labels}
                  footer={<Pagination page={unitPage} hrefFor={pageHref} noun={text.noun} />}
                />
              </div>
              <UnitsList
                rows={rows}
                showBalances={showBalances}
                unitHref={unitHref}
                labels={labels}
              />
              <Pagination page={unitPage} hrefFor={pageHref} noun={text.noun} placement="list" />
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
