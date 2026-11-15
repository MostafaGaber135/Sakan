'use client';

import { useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { DIALOG_PARAM } from '@/lib/dialogs';
import { withoutDialog } from '@/lib/dialog-links';

export function useUrlDialog(name: string, linkedParams: readonly string[] = []) {
  const searchParams = useSearchParams();
  const open = searchParams.get(DIALOG_PARAM) === name;

  // Only the address changes, so the dialog closes at once without rendering the page again.
  const close = useCallback(() => {
    window.history.replaceState(
      null,
      '',
      withoutDialog(new URL(window.location.href), linkedParams),
    );
  }, [linkedParams]);

  return { open, close };
}
