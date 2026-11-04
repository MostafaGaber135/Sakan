'use client';

import { useLayoutEffect, useState } from 'react';

let hydrated = false;

export function useMountedAfterHydration() {
  const [afterHydration] = useState(() => hydrated);
  useLayoutEffect(() => {
    hydrated = true;
  }, []);
  return afterHydration;
}
