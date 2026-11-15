import { Skeleton } from '@/components/ui/skeleton';
import { getDictionary } from '@/server/i18n';

const STAT_COUNT = 4;
const ROW_COUNT = 5;

/** The skeleton every workspace page shows while its data loads. */
export async function WorkspaceSkeleton() {
  const text = (await getDictionary()).common;
  return (
    <div
      aria-busy="true"
      aria-label={text.loading}
      className="flex animate-fade-in-late flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border md:grid-cols-4">
        {Array.from({ length: STAT_COUNT }, (_, index) => (
          <div key={index} className="flex flex-col gap-3 bg-surface p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-6 w-32" />
          </div>
        ))}
      </div>
      <div className="flex flex-col rounded-md border border-border bg-surface">
        {Array.from({ length: ROW_COUNT }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border-b border-border px-5 py-4 last:border-b-0"
          >
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 flex-1" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
