'use client';

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type PusherClient from 'pusher-js';
import { presenceChannel, userChannel } from '@/lib/realtime-channels';

const AUTH_ENDPOINT = '/api/pusher/auth';
const CONNECTED = 'connected';

export type RealtimeConfig = { key: string; cluster: string };

type Listener = (data: unknown) => void;

type RealtimeValue = {
  connected: boolean;
  onlineIds: ReadonlySet<string>;
  socketId: () => string | undefined;
  listen: (channel: string, event: string, listener: Listener) => () => void;
};

const OFFLINE: RealtimeValue = {
  connected: false,
  onlineIds: new Set(),
  socketId: () => undefined,
  listen: () => () => undefined,
};

const RealtimeContext = createContext<RealtimeValue>(OFFLINE);

export function useRealtime() {
  return use(RealtimeContext);
}

function isLongLived(channel: string, userId: string, workspaceId: string) {
  return channel === userChannel(userId) || channel === presenceChannel(workspaceId);
}

function memberIds(channel: ReturnType<PusherClient['subscribe']>) {
  const ids = new Set<string>();
  const members = (
    channel as { members?: { each: (callback: (member: { id: string }) => void) => void } }
  ).members;
  members?.each((member) => ids.add(member.id));
  return ids;
}

type ProviderProps = {
  config: RealtimeConfig | null;
  userId: string;
  workspaceId: string;
  children: ReactNode;
};

/** Without Pusher configured, chats fall back to polling. */
export function RealtimeProvider({ config, userId, workspaceId, children }: ProviderProps) {
  const [client, setClient] = useState<PusherClient | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineIds, setOnlineIds] = useState<ReadonlySet<string>>(new Set());
  const key = config?.key;
  const cluster = config?.cluster;

  useEffect(() => {
    if (!key || !cluster) {
      return;
    }
    let instance: PusherClient | null = null;
    let cancelled = false;
    void import('pusher-js').then(({ default: Pusher }) => {
      if (cancelled) {
        return;
      }
      instance = new Pusher(key, {
        cluster,
        channelAuthorization: { endpoint: AUTH_ENDPOINT, transport: 'ajax' },
      });
      instance.connection.bind('state_change', ({ current }: { current: string }) =>
        setConnected(current === CONNECTED),
      );
      instance.subscribe(userChannel(userId));
      const presence = instance.subscribe(presenceChannel(workspaceId));
      const sync = () => setOnlineIds(memberIds(presence));
      ['pusher:subscription_succeeded', 'pusher:member_added', 'pusher:member_removed'].forEach(
        (event) => presence.bind(event, sync),
      );
      setClient(instance);
    });
    return () => {
      cancelled = true;
      instance?.disconnect();
    };
  }, [key, cluster, userId, workspaceId]);

  const listen = useCallback(
    (name: string, event: string, listener: Listener) => {
      if (!client) {
        return () => undefined;
      }
      const channel = client.channel(name) ?? client.subscribe(name);
      channel.bind(event, listener);
      return () => {
        channel.unbind(event, listener);
        if (!isLongLived(name, userId, workspaceId)) {
          client.unsubscribe(name);
        }
      };
    },
    [client, userId, workspaceId],
  );

  // Stable between renders, so listeners don't resubscribe every time.
  const value = useMemo<RealtimeValue>(
    () =>
      client
        ? { connected, onlineIds, socketId: () => client.connection.socket_id, listen }
        : OFFLINE,
    [client, connected, onlineIds, listen],
  );

  return <RealtimeContext value={value}>{children}</RealtimeContext>;
}
