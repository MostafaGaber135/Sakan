import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Brand } from '@/components/shell/brand';

type StatusScreenProps = {
  icon: LucideIcon;
  title: ReactNode;
  body: ReactNode;
  action?: ReactNode;
  detail?: ReactNode;
  /** The app's name in the reader's language. */
  brand: string;
};

export function StatusScreen({
  icon: Icon,
  title,
  body,
  action,
  detail,
  brand,
}: StatusScreenProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-bg px-4 py-16">
      <Brand name={brand} />
      <section
        role="alert"
        className="flex w-full max-w-md flex-col items-center gap-2 rounded-md border border-border bg-surface px-6 py-10 text-center shadow-1"
      >
        <span className="mb-2 grid size-11 place-items-center rounded-[10px] border border-border bg-surface-2 text-text-2">
          <Icon size={20} strokeWidth={1.75} aria-hidden />
        </span>
        <h1 className="text-h2">{title}</h1>
        <p className="text-sm text-text-3">{body}</p>
        {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
        {detail && <p className="mt-3 font-mono text-xs text-text-3">{detail}</p>}
      </section>
    </main>
  );
}
