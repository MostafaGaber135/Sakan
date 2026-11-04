'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { errorReference } from '@/components/ui/error-details';

export default function WorkspaceError({ error, retry }: { error: unknown; retry: () => void }) {
  const reference = errorReference(error);
  return (
    <Card role="alert">
      <EmptyState
        icon={AlertTriangle}
        title="This page couldn't load"
        body={
          <>
            Check your connection and try again. Nothing you saved was lost.
            {reference && <span className="mt-2 block font-mono text-xs">{reference}</span>}
          </>
        }
        action={
          <Button size="sm" icon={RefreshCw} onClick={() => retry()}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}
