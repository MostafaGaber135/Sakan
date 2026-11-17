'use client';

import { useEffect, useRef, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { CHATS_CHANGED_EVENT, userChannel } from '@/lib/realtime-channels';
import { useRealtime } from './realtime';

/** With a live connection, polling is just a safety net. */
const SAFETY_POLL_MS = 30_000;

type ChatPollerProps = {
  activityUrl: string;
  latest: string | null;
  intervalMs: number;
  userId: string;
};

async function fetchLatest(url: string) {
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) {
    return undefined;
  }
  const body: { latest: string | null } = await response.json();
  return body.latest;
}

/** Checks a cheap endpoint and only refreshes when something changed, one refresh at a time. */
export function ChatPoller({ activityUrl, latest, intervalMs, userId }: ChatPollerProps) {
  const router = useRouter();
  const realtime = useRealtime();
  const [refreshing, startRefresh] = useTransition();
  const shown = useRef(latest);
  const busy = useRef(false);
  const pending = useRef(false);
  const pollRef = useRef<() => Promise<void>>(async () => undefined);

  useEffect(() => {
    shown.current = latest;
  }, [latest]);

  useEffect(() => {
    pollRef.current = async () => {
      if (busy.current) {
        pending.current = true;
        return;
      }
      if (document.visibilityState !== 'visible') {
        return;
      }
      const current = await fetchLatest(activityUrl).catch(() => undefined);
      if (current === undefined || current === shown.current) {
        return;
      }
      shown.current = current;
      busy.current = true;
      startRefresh(() => router.refresh());
    };
  }, [activityUrl, router]);

  useEffect(() => {
    busy.current = refreshing;
    if (!refreshing && pending.current) {
      pending.current = false;
      void pollRef.current();
    }
  }, [refreshing]);

  const { connected, listen } = realtime;
  useEffect(() => {
    const timer = setInterval(
      () => void pollRef.current(),
      connected ? SAFETY_POLL_MS : intervalMs,
    );
    return () => clearInterval(timer);
  }, [connected, intervalMs]);

  useEffect(
    () => listen(userChannel(userId), CHATS_CHANGED_EVENT, () => void pollRef.current()),
    [listen, userId],
  );

  return null;
}
