'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { applicationServerKey } from '@/lib/push-keys';
import {
  removePushSubscriptionAction,
  savePushSubscriptionAction,
} from '@/server/actions/chat-settings';
import { useDictionary } from '@/components/i18n/locale-provider';
import { useToast } from '@/components/ui/toast';

type ToggleState = 'checking' | 'blocked' | 'off' | 'on' | 'busy';

function supportsPush() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

/** Turns notifications for new chat messages on or off for this browser. */
export function NotificationsToggle({ publicKey }: { publicKey: string | null }) {
  const text = useDictionary().chat.notifications;
  const showToast = useToast();
  const [state, setState] = useState<ToggleState>('checking');

  useEffect(() => {
    if (!publicKey || !supportsPush()) {
      return;
    }
    void currentSubscription().then((subscription) => {
      if (subscription) {
        setState('on');
      } else {
        setState(Notification.permission === 'denied' ? 'blocked' : 'off');
      }
    });
  }, [publicKey]);

  async function turnOn(key: string) {
    setState('busy');
    if ((await Notification.requestPermission()) !== 'granted') {
      setState('blocked');
      showToast({ tone: 'danger', title: text.blocked });
      return;
    }
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(key),
    });
    const result = await savePushSubscriptionAction(subscription.toJSON());
    if (result.error) {
      await subscription.unsubscribe();
      setState('off');
      showToast({ tone: 'danger', title: result.error });
      return;
    }
    setState('on');
    showToast({ tone: 'success', title: text.turnedOn });
  }

  async function turnOff() {
    setState('busy');
    const subscription = await currentSubscription();
    if (subscription) {
      await removePushSubscriptionAction(subscription.endpoint);
      await subscription.unsubscribe();
    }
    setState('off');
  }

  if (!publicKey || state === 'checking') {
    return null;
  }
  const on = state === 'on';
  const label = state === 'blocked' ? text.blocked : on ? text.turnOff : text.turnOn;
  const Icon = on ? Bell : BellOff;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      disabled={state === 'busy' || state === 'blocked'}
      onClick={() => void (on ? turnOff() : turnOn(publicKey))}
      className="grid size-8 place-items-center rounded-md text-text-2 hover:bg-surface-2 hover:text-text disabled:opacity-50"
    >
      <Icon size={17} strokeWidth={1.75} aria-hidden />
    </button>
  );
}
