import type { Metadata } from 'next';
import { WifiOff } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { StatusScreen } from '@/components/ui/status-screen';
import { getDictionary } from '@/server/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const dictionary = await getDictionary();
  return { title: `${dictionary.status.offlineTitle} · ${dictionary.common.brand}` };
}

export default async function OfflinePage() {
  const dictionary = await getDictionary();
  return (
    <StatusScreen
      icon={WifiOff}
      brand={dictionary.common.brand}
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
