'use client';

import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { DIALOG_PARAM } from '@/lib/dialogs';

export function useUrlDialog(name: string, linkedParams: readonly string[] = []) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const open = searchParams.get(DIALOG_PARAM) === name;

  const close = useCallback(() => {
    const params = new URLSearchParams(searchParams);
    for (const param of [DIALOG_PARAM, ...linkedParams]) {
      params.delete(param);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [linkedParams, pathname, router, searchParams]);

  return { open, close };
}
