'use client';

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react';
import type { BuildingFormState } from '@/server/actions/building';

type BuildingFormProps = {
  action: (prevState: BuildingFormState, formData: FormData) => Promise<BuildingFormState>;
};

export function BuildingForm({ action }: BuildingFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex items-start gap-2">
      <div className="flex-1">
        <input
          name="name"
          placeholder="Building name, e.g. Block B"
          className="w-full rounded border p-2"
        />
        {state.fieldErrors?.name && (
          <p className="mt-1 text-sm text-red-600">{state.fieldErrors.name[0]}</p>
        )}
        {state.error && <p className="mt-1 text-sm text-red-600">{state.error}</p>}
      </div>
      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? 'Adding...' : 'Add building'}
      </button>
    </form>
  );
}