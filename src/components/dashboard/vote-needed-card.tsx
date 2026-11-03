import Link from 'next/link';
import { ChevronRight, Vote } from 'lucide-react';

type VoteNeededCardProps = {
  question: string;
  meta: string;
  href: string;
};

export function VoteNeededCard({ question, meta, href }: VoteNeededCardProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-md border border-accent bg-surface px-4 py-3 text-text no-underline shadow-[inset_0_0_0_1px_var(--accent)] hover:bg-accent-subtle"
    >
      <Vote size={18} strokeWidth={1.75} aria-hidden className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-medium">Vote needed: {question}</span>
        <span className="block text-xs text-text-3">{meta}</span>
      </span>
      <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="icon-flip text-text-3" />
    </Link>
  );
}
