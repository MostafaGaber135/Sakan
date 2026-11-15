'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { Button, ButtonLink } from '@/components/ui/button';
import { errorReference } from '@/components/ui/error-details';
import { StatusScreen } from '@/components/ui/status-screen';
import { useDictionary } from '@/components/i18n/locale-provider';

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  const dictionary = useDictionary();
  const text = dictionary.status;
  const reference = errorReference(error);
  return (
    <StatusScreen
      icon={AlertTriangle}
      brand={dictionary.common.brand}
      title={text.errorTitle}
      body={text.errorBody}
      detail={reference && dictionary.ui.reference(reference)}
      action={
        <>
          <Button variant="primary" icon={RefreshCw} onClick={() => retry()}>
            {dictionary.common.tryAgain}
          </Button>
          <ButtonLink href={HOME_PATH}>{text.yourWorkspaces}</ButtonLink>
        </>
      }
    />
  );
}
