import type { ComponentProps } from 'react';
import { cx } from '@/lib/class-names';
import { ButtonLink } from './button';

/** A page's main action, floating above the phone tab bar. */
export function FloatingAction({ className, ...props }: ComponentProps<typeof ButtonLink>) {
  return (
    <ButtonLink
      data-floating-action
      variant="primary"
      className={cx('fixed inset-e-4 bottom-20 z-20 shadow-2 md:hidden', className)}
      {...props}
    />
  );
}
