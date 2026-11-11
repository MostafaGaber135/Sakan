'use client';

import { useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type ChatPollerProps = {
  activityUrl: string;
  /** The latest activity the current render already shows. */
  latest: string | null;
  intervalMs: number;
};

async function fetchLatest(url: string) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    return undefined;
  }
  const body: { latest: string | null } = await response.json();
  return body.latest;
}

/**
 * Asks a cheap endpoint whether anything changed and re-renders only then, one refresh at a
 * time, so a slow render never piles up behind the next poll or blocks sending a message.
 */
export function ChatPoller({ activityUrl, latest, intervalMs }: ChatPollerProps) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const shown = useRef(latest);
  const busy = useRef(false);

  useEffect(() => {
    shown.current = latest;
  }, [latest]);

  useEffect(() => {
    busy.current = refreshing;
  }, [refreshing]);

  useEffect(() => {
    async function poll() {
      if (busy.current || document.visibilityState !== 'visible') {
        return;
      }
      const current = await fetchLatest(activityUrl).catch(() => undefined);
      if (current === undefined || current === shown.current) {
        return;
      }
      shown.current = current;
      busy.current = true;
      startRefresh(() => router.refresh());
    }

    const timer = setInterval(poll, intervalMs);
    return () => clearInterval(timer);
  }, [activityUrl, intervalMs, router]);

  return null;
}
