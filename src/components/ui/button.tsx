import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Spinner } from './spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'destructive-soft';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

type ButtonLook = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconOnly?: boolean;
  block?: boolean;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border-border-strong bg-surface text-text shadow-1 hover:bg-surface-2',
  ghost: 'text-text-2 hover:bg-surface-2 hover:text-text',
  destructive: 'bg-danger text-on-danger hover:bg-danger-hover',
  'destructive-soft':
    'border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-surface text-danger-text hover:bg-danger-subtle',
};

// Mobile (below sm) keeps every touch target at 44px, as the boards require.
const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-7 gap-1.5 px-2 text-sm',
  sm: 'h-9 gap-1.5 px-2.5 text-base sm:h-8 sm:text-sm',
  md: 'h-11 gap-2 px-3.5 text-[15px] sm:h-9 sm:text-base',
  lg: 'h-11 gap-2 px-[18px] text-[15px]',
};

const ICON_ONLY_CLASSES: Record<ButtonSize, string> = {
  xs: 'w-7 px-0',
  sm: 'w-9 px-0 sm:w-8',
  md: 'w-11 px-0 sm:w-9',
  lg: 'w-11 px-0',
};

const ICON_SIZES: Record<ButtonSize, number> = { xs: 16, sm: 16, md: 18, lg: 18 };

export function buttonClasses({
  variant = 'secondary',
  size = 'md',
  iconOnly = false,
  block = false,
}: ButtonLook) {
  return cx(
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-sm border border-transparent font-medium whitespace-nowrap no-underline transition-[background-color,border-color,color,box-shadow] duration-100',
    // A loading button is disabled too, but keeps its full colour like the boards show.
    '[&:disabled:not([aria-busy])]:cursor-not-allowed [&:disabled:not([aria-busy])]:opacity-45 disabled:shadow-none aria-busy:cursor-progress',
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    iconOnly && ICON_ONLY_CLASSES[size],
    block && 'w-full',
  );
}

function ButtonContent({
  icon: Icon,
  size = 'md',
  loading,
  children,
}: {
  icon?: LucideIcon;
  size?: ButtonSize;
  loading?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      {loading ? (
        <Spinner />
      ) : (
        Icon && <Icon size={ICON_SIZES[size]} strokeWidth={1.75} aria-hidden />
      )}
      {children}
    </>
  );
}

type ButtonProps = ComponentProps<'button'> & ButtonLook & { loading?: boolean };

export function Button({
  variant,
  size,
  icon,
  iconOnly,
  block,
  loading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonClasses({ variant, size, iconOnly, block }), className)}
      {...props}
    >
      <ButtonContent icon={icon} size={size} loading={loading}>
        {children}
      </ButtonContent>
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & ButtonLook;

export function ButtonLink({
  variant,
  size,
  icon,
  iconOnly,
  block,
  className,
  children,
  ...props
}: ButtonLinkProps) {
  return (
    <Link className={cx(buttonClasses({ variant, size, iconOnly, block }), className)} {...props}>
      <ButtonContent icon={icon} size={size}>
        {children}
      </ButtonContent>
    </Link>
  );
}
