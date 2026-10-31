'use client';

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react';
import type { ResidentFormState } from '@/server/actions/resident';

type MemberOption = {
  userId: string;
  name: string;
};

type ResidentFormProps = {
  action: (prevState: ResidentFormState, formData: FormData) => Promise<ResidentFormState>;
  unitId: string;
  members: MemberOption[];
};

export function ResidentForm({ action, unitId, members }: ResidentFormProps) {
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
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
      <input type="hidden" name="unitId" value={unitId} />

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm">
          Member
          <select name="userId" className="mt-1 block w-full rounded border p-2">
            {members.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.name}
              </option>
            ))}
          </select>
          {state.fieldErrors?.userId && (
            <p className="mt-1 text-sm text-red-600">{state.fieldErrors.userId[0]}</p>
          )}
        </label>

        <label className="block text-sm">
          Type
          <select name="type" defaultValue="OWNER" className="mt-1 block w-full rounded border p-2">
            <option value="OWNER">Owner</option>
            <option value="TENANT">Tenant</option>
          </select>
        </label>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isRepresentative" />
        Representative of this unit (votes on its behalf)
      </label>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? 'Adding...' : 'Add resident'}
      </button>
    </form>
  );
}