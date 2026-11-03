import Link from 'next/link';
import { HOME_PATH } from '@/lib/paths';

// The Sakan mark: an arch on the accent square.
export function BrandMark() {
  return (
    <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-sm bg-accent">
      <span className="h-3 w-2.5 rounded-t-[5px] border-2 border-b-0 border-on-accent" />
    </span>
  );
}

export function Brand() {
  return (
    <Link
      href={HOME_PATH}
      className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-text no-underline"
    >
      <BrandMark />
      Sakan
    </Link>
  );
}

const MAX_MARK_LETTERS = 3;

/** "Nile Tower, Zamalek" → "NT"; "Block 14, Madinaty" → "B14". */
export function workspaceInitials(name: string) {
  const firstPart = name.split(',')[0] ?? name;
  return firstPart
    .trim()
    .split(/\s+/)
    .map((word) => (/^\d+$/.test(word) ? word : word[0]))
    .join('')
    .toUpperCase()
    .slice(0, MAX_MARK_LETTERS);
}

export function WorkspaceMark({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={
        large
          ? 'grid size-11 shrink-0 place-items-center rounded-sm border border-border bg-surface-3 text-sm font-semibold'
          : 'grid size-7 shrink-0 place-items-center rounded-sm border border-border bg-surface-3 text-[11px] font-semibold'
      }
    >
      {workspaceInitials(name)}
    </span>
  );
}
