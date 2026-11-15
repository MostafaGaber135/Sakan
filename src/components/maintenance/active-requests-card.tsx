import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import type { MaintenancePriority } from '@/generated/prisma/client';
import type { RequestStage } from '@/lib/maintenance-list';
import { Card, CardHeader } from '@/components/ui/card';
import { PriorityPill, StagePill } from './request-pills';

export type ActiveRequestItem = {
  id: string;
  href: string;
  title: string;
  stage: RequestStage;
  priority: MaintenancePriority;
  meta: string;
};

type ActiveRequestsCardProps = {
  title: string;
  allHref: string;
  allLabel: string;
  items: ActiveRequestItem[];
  showPriority?: boolean;
  empty: ReactNode;
};

export function ActiveRequestsCard({
  title,
  allHref,
  allLabel,
  items,
  showPriority = false,
  empty,
}: ActiveRequestsCardProps) {
  return (
    <Card>
      <CardHeader
        title={title}
        aside={
          <Link href={allHref} className="text-sm">
            {allLabel}
          </Link>
        }
      />
      {items.length === 0 ? (
        empty
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id} className="border-b border-border last:border-b-0">
              <Link
                href={item.href}
                prefetch={false}
                className="flex min-h-14 items-center gap-3 px-5 py-3 text-text no-underline hover:bg-surface-2"
              >
                {showPriority && <PriorityPill priority={item.priority} />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{item.title}</span>
                  <span className="truncate text-xs text-text-3">{item.meta}</span>
                </span>
                <StagePill stage={item.stage} />
                {showPriority && (
                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden
                    className="icon-flip shrink-0 text-text-3"
                  />
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
