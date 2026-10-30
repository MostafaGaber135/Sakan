import Link from 'next/link';
import { requireMember } from '@/server/auth/permissions';
import { can } from '@/lib/permissions';
import { listBuildings } from '@/server/services/building';
import { listUnits } from '@/server/services/unit';
import { createBuildingAction } from '@/server/actions/building';
import { createUnitAction, updateUnitAction } from '@/server/actions/unit';
import { BuildingForm } from '@/components/units/building-form';
import { UnitForm } from '@/components/units/unit-form';

type UnitsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default async function UnitsPage({ params }: UnitsPageProps) {
  const { workspaceId } = await params;
  const { workspace, membership } = await requireMember(workspaceId);

  const [buildings, units] = await Promise.all([
    listBuildings(workspaceId),
    listUnits(workspaceId),
  ]);

  const canManageBuildings = can(membership.role, 'buildings:manage');
  const canManageUnits = can(membership.role, 'units:manage');
  const buildingOptions = buildings.map(({ id, name }) => ({ id, name }));

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-8">
      <div>
        <Link href={`/workspaces/${workspaceId}`} className="mb-6 inline-block text-sm underline">
          {workspace.name}
        </Link>
        <h1 className="text-2xl font-bold">Units</h1>
      </div>

      {canManageBuildings && (
        <section className="space-y-2">
          <h2 className="font-semibold">Add a building</h2>
          <BuildingForm action={createBuildingAction.bind(null, workspaceId)} />
        </section>
      )}

{canManageUnits && (
  <section className="space-y-2 rounded-lg border p-4">
    <h2 className="font-semibold">Add a unit</h2>
    {buildingOptions.length === 0 ? (
      <p className="text-sm text-gray-500">Add a building first.</p>
    ) : (
      <UnitForm
        action={createUnitAction.bind(null, workspaceId)}
        buildings={buildingOptions}
      />
    )}
  </section>
)}

      {buildings.map((building) => {
        const buildingUnits = units.filter((unit) => unit.buildingId === building.id);

        return (
          <section key={building.id} className="space-y-2">
            <h2 className="text-lg font-semibold">{building.name}</h2>

            {buildingUnits.length === 0 ? (
              <p className="text-sm text-gray-500">No units yet.</p>
            ) : (
              <ul className="space-y-2">
                {buildingUnits.map((unit) => (
                  <li key={unit.id} className="space-y-2 rounded-lg border p-4">
                    <p className="font-medium">Unit {unit.number}</p>
                    <p className="text-sm text-gray-500">
                      Floor {unit.floor} · {unit.areaSqm} m² · {unit.occupants} occupants
                    </p>

                    {canManageUnits && (
                      <details>
                        <summary className="cursor-pointer text-sm underline">Edit</summary>
                        <div className="mt-3">
                          <UnitForm
                            action={updateUnitAction.bind(null, workspaceId, unit.id)}
                            buildings={buildingOptions}
                            defaultValues={{
                              buildingId: unit.buildingId,
                              number: unit.number,
                              floor: unit.floor,
                              areaSqm: unit.areaSqm,
                              occupants: unit.occupants,
                            }}
                          />
                        </div>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </main>
  );
}