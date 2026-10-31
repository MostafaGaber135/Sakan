'use client';

import { useActionState } from 'react';
import type { FormState } from '@/lib/form-state';

type ProfileButtonProps = {
  action: (prevState: FormState) => Promise<FormState>;
  label: string;
  pendingLabel: string;
};

export function ProfileButton({ action, label, pendingLabel }: ProfileButtonProps) {
  const [state, formAction, isPending] = useActionState(action, {});

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <button type="submit" disabled={isPending} className="text-sm underline disabled:opacity-50">
        {isPending ? pendingLabel : label}
      </button>
      {state.error && <span className="text-xs text-red-600">{state.error}</span>}
      {state.success && state.message && (
        <span className="text-xs text-green-700">{state.message}</span>
      )}
    </form>
  );
}
