import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { StatusScreen } from '@/components/ui/status-screen';

export const metadata: Metadata = { title: 'Offline · Sakan' };

export default function OfflinePage() {
  return (
    <StatusScreen
      icon={WifiOff}
      title="You're offline"
      body="Sakan needs a connection to show your building's latest numbers. Check your internet and try again."
      action={
        <ButtonLink href={HOME_PATH} variant="primary">
          Try again
        </ButtonLink>
      }
    />
  );
}
