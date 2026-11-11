'use client';

import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { shiftPeriod } from '@/lib/money';
import { ButtonLink } from '@/components/ui/button';
import { MonthPicker } from '@/components/ui/date-pickers';
import { useHrefWith } from '@/components/ui/use-href-with';
import { useDictionary } from '@/components/i18n/locale-provider';

const PERIOD_PARAM = 'period';

export function MonthSwitcher({ period, current }: { period: string; current: string }) {
  const router = useRouter();
  const hrefWith = useHrefWith();
  const hrefFor = (next: string) => hrefWith({ [PERIOD_PARAM]: next });
  const text = useDictionary().expenses;

  return (
    <div className="flex items-center gap-2">
      <ButtonLink
        href={hrefFor(shiftPeriod(period, -1))}
        iconOnly
        icon={ChevronLeft}
        aria-label={text.previousMonth}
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
        aria-label={text.nextMonth}
        className="icon-flip"
        scroll={false}
      />
    </div>
  );
}
