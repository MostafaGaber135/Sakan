'use client';

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type FormEvent,
  type ReactNode,
} from 'react';
import type { FormState } from '@/lib/form-state';

type FormShellProps = {
  action: (prevState: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  resetOnSuccess?: boolean;
  children: ReactNode;
};

export function FormShell({ action, submitLabel, resetOnSuccess = true, children }: FormShellProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success && resetOnSuccess) {
      formRef.current?.reset();
    }
  }, [state, resetOnSuccess]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  const fieldMessages = Object.values(state.fieldErrors ?? {})
    .flat()
    .filter((message): message is string => Boolean(message));

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
      {children}

      {fieldMessages.map((message) => (
        <p key={message} className="text-sm text-red-600">
          {message}
        </p>
      ))}
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.success && state.message && (
        <p className="text-sm text-green-700">{state.message}</p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="rounded bg-black px-4 py-2 text-white disabled:opacity-50"
      >
        {isPending ? 'Saving...' : submitLabel}
      </button>
    </form>
  );
}