'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Lock, X } from 'lucide-react';
import { DEMO_BLOCKED_PARAM, DEMO_BLOCKED_VALUE } from '@/lib/demo';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/**
 * A blocked action sends the visitor back here with ?demo=blocked. The notice is drawn on the
 * server too, so it shows even when the form was sent without JavaScript.
 */
export function DemoBlockedNotice() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const text = useDictionary().demo;
  if (params.get(DEMO_BLOCKED_PARAM) !== DEMO_BLOCKED_VALUE) {
    return null;
  }

  const dismiss = () => {
    const rest = new URLSearchParams(params);
    rest.delete(DEMO_BLOCKED_PARAM);
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  return (
    <div className="fixed inset-x-3 bottom-24 z-50 mx-auto max-w-md md:bottom-6">
      <Alert
        tone="warning"
        icon={Lock}
        title={text.blockedTitle}
        body={text.blockedBody}
        className="shadow-lg"
        action={
          <Button variant="ghost" size="sm" iconOnly aria-label={text.dismiss} onClick={dismiss}>
            <X aria-hidden className="size-4" />
          </Button>
        }
      />
    </div>
  );
}
