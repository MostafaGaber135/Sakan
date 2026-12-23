import { Skeleton } from '@/components/ui/skeleton';
import { getDictionary } from '@/server/i18n';

const ROW_WIDTHS = ['w-72', 'w-56', 'w-64', 'w-48'];

export default async function NotificationsLoading() {
  const text = (await getDictionary()).notifications;
  return (
    <main
      aria-busy="true"
      aria-label={text.loading}
      className="mx-auto flex w-full max-w-180 animate-fade-in-late flex-col gap-6 px-4 pt-4 page-bottom md:px-10 md:pt-24"
    >
      <Skeleton className="h-7 w-44" />
      <div className="flex flex-col rounded-md border border-border bg-surface">
        {ROW_WIDTHS.map((width) => (
          <div key={width} className="flex items-start gap-3 border-b border-border px-5 py-4">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className={`h-3 ${width}`} />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
