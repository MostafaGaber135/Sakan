'use client';

import { useActionState } from 'react';
import type { ResidentFormState } from '@/server/actions/resident';

type ActionButtonProps = {
  action: (prevState: ResidentFormState) => Promise<ResidentFormState>;
  label: string;
  pendingLabel: string;
  className?: string;
};

export function ActionButton({ action, label, pendingLabel, className }: ActionButtonProps) {
  const [state, formAction, isPending] = useActionState(action, {});

  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <button type="submit" disabled={isPending} className={`underline disabled:opacity-50 ${className ?? ''}`}>
        {isPending ? pendingLabel : label}
      </button>
      {state.error && <span className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}