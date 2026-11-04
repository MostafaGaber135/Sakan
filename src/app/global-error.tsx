'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { errorReference } from '@/components/ui/error-details';
import { StatusScreen } from '@/components/ui/status-screen';
import './globals.css';

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" dir="ltr" data-theme="light">
      <body>
        <title>Something went wrong · Sakan</title>
        <StatusScreen
          icon={AlertTriangle}
          title="Sakan ran into a problem"
          body="Something failed while loading the app. Try again in a moment."
          detail={errorReference(error)}
          action={
            <Button variant="primary" icon={RefreshCw} onClick={() => retry()}>
              Try again
            </Button>
          }
        />
      </body>
    </html>
  );
}
