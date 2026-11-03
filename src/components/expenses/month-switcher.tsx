'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftPeriod } from '@/lib/money';
import { ButtonLink } from '@/components/ui/button';
import { MonthPicker } from '@/components/ui/date-pickers';
import { useHrefWith } from '@/components/ui/use-href-with';

const PERIOD_PARAM = 'period';

// Previous and next month around a month picker; the period lives in the URL.
export function MonthSwitcher({ period, current }: { period: string; current: string }) {
  const router = useRouter();
  const hrefWith = useHrefWith();
  const hrefFor = (next: string) => hrefWith({ [PERIOD_PARAM]: next });

  return (
    <div className="flex items-center gap-2">
      <ButtonLink
        href={hrefFor(shiftPeriod(period, -1))}
        iconOnly
        icon={ChevronLeft}
        aria-label="Previous month"
        className="icon-flip"
        scroll={false}
      />
      <MonthPicker
        key={period}
        value={period}
        current={current}
        onSelect={(next) => router.push(hrefFor(next), { scroll: false })}
      />
      <ButtonLink
        href={hrefFor(shiftPeriod(period, 1))}
        iconOnly
        icon={ChevronRight}
        aria-label="Next month"
        className="icon-flip"
        scroll={false}
      />
    </div>
  );
}
