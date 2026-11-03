import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type EmptyStateProps = {
  icon: LucideIcon;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
};

// Says what will appear and offers the one action that makes it appear; pass no action
// for roles that can't act.
export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
      <span className="mb-1.5 grid size-10 place-items-center rounded-[10px] border border-border bg-surface text-text-3 shadow-1">
        <Icon size={18} strokeWidth={1.75} aria-hidden />
      </span>
      <p className="text-h3">{title}</p>
      {body && <p className="max-w-sm text-sm text-text-3">{body}</p>}
      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}
