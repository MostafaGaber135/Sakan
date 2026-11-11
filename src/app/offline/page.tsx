import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { StatusScreen } from '@/components/ui/status-screen';
import { getDictionary } from '@/server/i18n';

export const metadata: Metadata = { title: 'Offline · Sakan' };

export default async function OfflinePage() {
  const dictionary = await getDictionary();
  return (
    <StatusScreen
      icon={WifiOff}
      title={dictionary.status.offlineTitle}
      body={dictionary.status.offlineBody}
      action={
        <ButtonLink href={HOME_PATH} variant="primary">
          {dictionary.common.tryAgain}
        </ButtonLink>
      }
    />
  );
}
