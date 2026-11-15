'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { errorReference } from '@/components/ui/error-details';
import { StatusScreen } from '@/components/ui/status-screen';
import './globals.css';

// This screen replaces the root layout, so the reader's language isn't known: show both.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light">
      <body>
        <title>حدث خطأ · Something went wrong · Sakan</title>
        <StatusScreen
          icon={AlertTriangle}
          brand="سكن"
          title={
            <>
              واجه سكن مشكلة
              <span lang="en" dir="ltr" className="block text-base text-text-2">
                Sakan ran into a problem
              </span>
            </>
          }
          body={
            <>
              حدث خطأ أثناء تحميل التطبيق. حاول مرة أخرى بعد قليل.
              <span lang="en" dir="ltr" className="block">
                Something failed while loading the app. Try again in a moment.
              </span>
            </>
          }
          detail={errorReference(error)}
          action={
            <Button variant="primary" icon={RefreshCw} onClick={() => retry()}>
              حاول مرة أخرى · Try again
            </Button>
          }
        />
      </body>
    </html>
  );
}
