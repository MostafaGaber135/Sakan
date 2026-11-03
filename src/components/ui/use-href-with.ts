'use client';

import { useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

// Builds links to the current page with some search params changed. Client components use it
// instead of receiving href functions, which cannot cross from the server.
export function useHrefWith() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useCallback(
    (changes: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(changes)) {
        if (value) {
          params.set(key, value);
        } else {
          params.delete(key);
        }
      }
      const query = params.toString();
      return query ? `${pathname}?${query}` : pathname;
    },
    [pathname, searchParams],
  );
}
