'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { errorReference } from '@/components/ui/error-details';
import { useDictionary } from '@/components/i18n/locale-provider';

export default function WorkspaceError({ error, retry }: { error: unknown; retry: () => void }) {
  const reference = errorReference(error);
  const dictionary = useDictionary();
  return (
    <Card role="alert">
      <EmptyState
        icon={AlertTriangle}
        title={dictionary.status.sectionErrorTitle}
        body={
          <>
            {dictionary.status.sectionErrorBody}
            {reference && (
              <span className="mt-2 block font-mono text-xs">
                {dictionary.ui.reference(reference)}
              </span>
            )}
          </>
        }
        action={
          <Button size="sm" icon={RefreshCw} onClick={() => retry()}>
            {dictionary.common.tryAgain}
          </Button>
        }
      />
    </Card>
  );
}
