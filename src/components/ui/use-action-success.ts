'use client';

import { useEffect, useRef } from 'react';
import type { FormState } from '@/lib/form-state';

// Calls `onSuccess` once for every successful action result, e.g. to toast, reset and close.
export function useActionSuccess<Values>(
  state: FormState<Values>,
  onSuccess: (state: FormState<Values>) => void,
) {
  const latest = useRef(onSuccess);
  useEffect(() => {
    latest.current = onSuccess;
  });

  useEffect(() => {
    if (state.success) {
      latest.current(state);
    }
  }, [state]);
}
