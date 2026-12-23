import type { ComponentProps } from 'react';
import { cx } from '@/lib/class-names';
import { ButtonLink } from './button';

/**
 * A page's main action, floating above the phone tab bar. Where Sakai's button is on (the shell
 * marks it), it sits beside that button, centred on it, so neither ever covers the other.
 */
export function FloatingAction({ className, ...props }: ComponentProps<typeof ButtonLink>) {
  return (
    <ButtonLink
      data-floating-action
      variant="primary"
      className={cx(
        'fixed inset-e-4 bottom-20 z-20 shadow-2 md:hidden',
        'group-data-[assistant]/shell:inset-e-22 group-data-[assistant]/shell:bottom-22',
        className,
      )}
      {...props}
    />
  );
}
