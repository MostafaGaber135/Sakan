'use client';

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react';
import type { UnitFormState } from '@/server/actions/unit';

type BuildingOption = {
  id: string;
  name: string;
};

type UnitValues = {
  buildingId: string;
  number: string;
  floor: number;
  areaSqm: number;
  occupants: number;
};

type UnitFormProps = {
  action: (prevState: UnitFormState, formData: FormData) => Promise<UnitFormState>;
  buildings: BuildingOption[];
  defaultValues?: UnitValues;
};

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-sm text-red-600">{messages[0]}</p>;
}

export function UnitForm({ action, buildings, defaultValues }: UnitFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const isEditing = defaultValues !== undefined;
  const fieldErrors = state.fieldErrors ?? {};

  useEffect(() => {
    if (state.success && !isEditing) {
      formRef.current?.reset();
    }
  }, [state, isEditing]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          Building
          <select
            name="buildingId"
            defaultValue={defaultValues?.buildingId ?? buildings[0]?.id}
            className="mt-1 block w-full rounded border p-2"
          >
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
          </select>
          <FieldError messages={fieldErrors.buildingId} />
        </label>

        <label className="block text-sm">
          Unit number
          <input
            name="number"
            defaultValue={defaultValues?.number}
            placeholder="e.g. 101 or 12A"
            className="mt-1 block w-full rounded border p-2"
          />
          <FieldError messages={fieldErrors.number} />
        </label>

        <label className="block text-sm">
          Floor
          <input
            name="floor"
            type="number"
            defaultValue={defaultValues?.floor ?? 0}
            className="mt-1 block w-full rounded border p-2"
          />
          <FieldError messages={fieldErrors.floor} />
        </label>

        <label className="block text-sm">
          Area (m²)
          <input
            name="areaSqm"
            type="number"
            defaultValue={defaultValues?.areaSqm}
            className="mt-1 block w-full rounded border p-2"
          />
          <FieldError messages={fieldErrors.areaSqm} />
        </label>

        <label className="block text-sm">
          Occupants
          <input
            name="occupants"
            type="number"
            defaultValue={defaultValues?.occupants ?? 1}
            className="mt-1 block w-full rounded border p-2"
          />
          <FieldError messages={fieldErrors.occupants} />
        </label>
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && (
        <p className="text-sm text-green-700">{isEditing ? 'Saved.' : 'Unit added.'}</p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? 'Saving...' : isEditing ? 'Save changes' : 'Add unit'}
      </button>
    </form>
  );
}