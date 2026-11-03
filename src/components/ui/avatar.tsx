import { Zap } from 'lucide-react';
import { cx } from '@/lib/class-names';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type AvatarKind = 'user' | 'system' | 'deleted';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'size-5 text-[9px]',
  sm: 'size-6 text-[10px]',
  md: 'size-8 text-xs',
  lg: 'size-10 text-base',
  xl: 'size-[72px] text-2xl',
};

const SYSTEM_ICON_SIZES: Record<AvatarSize, number> = { xs: 10, sm: 12, md: 14, lg: 18, xl: 28 };

const MAX_INITIALS = 2;

export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, MAX_INITIALS)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

type AvatarProps = {
  name: string;
  src?: string | null;
  size?: AvatarSize;
  kind?: AvatarKind;
  className?: string;
};

// Photo when uploaded, otherwise initials; cron actions and deleted accounts get their own look.
export function Avatar({ name, src, size = 'md', kind = 'user', className }: AvatarProps) {
  const base = cx(
    'inline-grid shrink-0 place-items-center overflow-hidden rounded-full leading-none font-semibold tracking-[0.02em]',
    SIZE_CLASSES[size],
    className,
  );

  if (kind === 'system') {
    return (
      <span className={cx(base, 'bg-text text-bg')} role="img" aria-label={name}>
        <Zap size={SYSTEM_ICON_SIZES[size]} strokeWidth={1.75} aria-hidden />
      </span>
    );
  }
  if (kind === 'deleted') {
    return (
      <span
        className={cx(base, 'border border-dashed border-border-strong bg-surface-2')}
        role="img"
        aria-label={name}
      />
    );
  }
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- avatars come from an access-checked route
    return <img src={src} alt={name} className={cx(base, 'object-cover')} />;
  }
  return (
    <span className={cx(base, 'bg-surface-3 text-text-2')} role="img" aria-label={name}>
      {initialsOf(name)}
    </span>
  );
}
