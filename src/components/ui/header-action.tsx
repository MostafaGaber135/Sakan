import type { ComponentProps } from 'react';
import { cx } from '@/lib/class-names';
import { ButtonLink } from './button';

/**
 * A page's main action on a phone, for the page header's action slot. It used to float above the
 * tab bar, where it covered a row of the list at some scroll position; in the header it never
 * sits over the page.
 */
export function HeaderAction({ className, ...props }: ComponentProps<typeof ButtonLink>) {
  return (
    <ButtonLink
      data-header-action
      variant="primary"
      size="sm"
      className={cx('shrink-0', className)}
      {...props}
    />
  );
}
