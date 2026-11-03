import { cx } from '@/lib/class-names';

// Pulses while loading; reduced-motion users get a still block.
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx('block animate-skeleton rounded-[4px] bg-surface-3', className)}
    />
  );
}
