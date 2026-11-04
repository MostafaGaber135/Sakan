'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { Button, ButtonLink } from '@/components/ui/button';
import { errorReference } from '@/components/ui/error-details';
import { StatusScreen } from '@/components/ui/status-screen';

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <StatusScreen
      icon={AlertTriangle}
      title="Something went wrong"
      body="This page couldn't load. Nothing you saved was lost — try again, or go back to your workspaces."
      detail={errorReference(error)}
      action={
        <>
          <Button variant="primary" icon={RefreshCw} onClick={() => retry()}>
            Try again
          </Button>
          <ButtonLink href={HOME_PATH}>Your workspaces</ButtonLink>
        </>
      }
    />
  );
}
