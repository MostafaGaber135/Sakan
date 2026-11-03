'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

type LiveRefreshProps = {
  intervalMs?: number;
};

export function LiveRefresh({ intervalMs = 5000 }: LiveRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        router.refresh();
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [router, intervalMs]);

  return null;
}
