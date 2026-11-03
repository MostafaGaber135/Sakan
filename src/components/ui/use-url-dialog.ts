'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export const DIALOG_PARAM = 'dialog';

// A dialog that is open while ?dialog=<name> is in the URL: any link can open it,
// Back closes it, and a refresh keeps it open.
export function useUrlDialog(name: string, param = DIALOG_PARAM) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const open = searchParams.get(param) === name;

  const close = useCallback(() => {
    const params = new URLSearchParams(searchParams);
    params.delete(param);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [param, pathname, router, searchParams]);

  return { open, close };
}
