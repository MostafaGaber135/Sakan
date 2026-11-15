'use client';

import { useTransition } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { revokeOtherSessionsAction, revokeSessionAction } from '@/server/actions/profile';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { useToast } from '@/components/ui/toast';
import { useDictionary } from '@/components/i18n/locale-provider';

export type DeviceView = {
  id: string;
  label: string;
  mobile: boolean;
  lastActive: string;
  ipAddress: string | null;
  current: boolean;
};

function useSignOut() {
  const showToast = useToast();
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<FormState>, title: string) {
    startTransition(async () => {
      const result = await action();
      showToast(
        result.error ? { tone: 'danger', title: result.error } : { tone: 'success', title },
      );
    });
  }
  return { pending, run };
}

function DeviceRow({ device }: { device: DeviceView }) {
  const { pending, run } = useSignOut();
  const text = useDictionary().profile.devices;
  const Icon = device.mobile ? Smartphone : Monitor;
  const when = device.current ? text.activeNow : text.lastActive(device.lastActive);

  return (
    <li className="flex min-h-14 items-center gap-3 border-b border-border px-5 py-3 last:border-b-0">
      <Icon size={20} strokeWidth={1.75} aria-hidden className="shrink-0 text-text-3" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{device.label}</span>
          {device.current && <Pill tone="accent">{text.thisDevice}</Pill>}
        </span>
        <span className="text-xs text-text-3">
          {when}
          {device.ipAddress && (
            <>
              {' · '}
              <span className="latin-digits">{device.ipAddress}</span>
            </>
          )}
        </span>
      </div>
      {!device.current && (
        <Button
          variant="ghost"
          size="sm"
          loading={pending}
          onClick={() => run(() => revokeSessionAction(device.id), text.signedOutThere)}
        >
          {text.signOut}
        </Button>
      )}
    </li>
  );
}

export function DevicesCard({ devices }: { devices: DeviceView[] }) {
  const { pending, run } = useSignOut();
  const hasOthers = devices.some((device) => !device.current);
  const text = useDictionary().profile.devices;

  return (
    <Card id="devices" aria-labelledby="devices-heading" className="scroll-mt-20">
      <CardHeader
        title={<span id="devices-heading">{text.title}</span>}
        aside={
          hasOthers && (
            <Button
              size="sm"
              loading={pending}
              onClick={() => run(revokeOtherSessionsAction, text.signedOutOthers)}
            >
              {text.signOutOthers}
            </Button>
          )
        }
      />
      <ul>
        {devices.map((device) => (
          <DeviceRow key={device.id} device={device} />
        ))}
      </ul>
    </Card>
  );
}
