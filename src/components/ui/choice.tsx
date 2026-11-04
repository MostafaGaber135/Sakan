import type { ComponentProps, ReactNode } from 'react';
import { cx } from '@/lib/class-names';
import { ActiveIndicator } from '@/components/motion/active-indicator';

type ChoiceProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode;
  description?: ReactNode;
};

const BOX =
  'mt-0.5 grid size-4 shrink-0 cursor-pointer appearance-none place-content-center border border-border-strong bg-surface focus-visible:shadow-focus disabled:cursor-not-allowed disabled:opacity-45';

const CHECK_MARK =
  "checked:border-accent checked:bg-accent checked:after:size-3 checked:after:bg-on-accent checked:after:content-[''] checked:after:[mask:var(--check-mask)_center/contain_no-repeat]";

function ChoiceRow({
  label,
  description,
  children,
}: {
  label: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-base sm:min-h-0">
      {children}
      <span className="flex flex-col">
        <span>{label}</span>
        {description && <span className="mt-0.5 text-xs text-text-3">{description}</span>}
      </span>
    </label>
  );
}

export function Checkbox({ label, description, className, ...props }: ChoiceProps) {
  return (
    <ChoiceRow label={label} description={description}>
      <input
        type="checkbox"
        className={cx(BOX, 'rounded-[4px]', CHECK_MARK, className)}
        {...props}
      />
    </ChoiceRow>
  );
}

export function Radio({ label, description, className, ...props }: ChoiceProps) {
  return (
    <ChoiceRow label={label} description={description}>
      <input
        type="radio"
        className={cx(BOX, 'rounded-full checked:border-[5px] checked:border-accent', className)}
        {...props}
      />
    </ChoiceRow>
  );
}

export function Switch({ label, description, className, ...props }: ChoiceProps) {
  return (
    <ChoiceRow label={label} description={description}>
      <input
        type="checkbox"
        role="switch"
        className={cx(
          "relative mt-px h-4.5 w-8 shrink-0 cursor-pointer appearance-none rounded-full border border-border-strong bg-surface-3 after:absolute after:inset-s-0.5 after:top-0.5 after:size-3 after:rounded-full after:bg-surface after:shadow-1 after:transition-[inset-inline-start] after:content-[''] checked:border-accent checked:bg-accent checked:after:inset-s-4 focus-visible:shadow-focus",
          className,
        )}
        {...props}
      />
    </ChoiceRow>
  );
}

type RadioCardProps = ChoiceProps & { indicatorId?: string; highlight?: boolean };

const CHECKED_CARD = 'rounded-md bg-accent-subtle shadow-[inset_0_0_0_1px_var(--accent)]';

export function RadioCard({
  label,
  description,
  className,
  indicatorId,
  highlight = false,
  ...props
}: RadioCardProps) {
  return (
    <label
      className={cx(
        'relative isolate flex cursor-pointer items-start gap-3 rounded-md border border-border-strong bg-surface px-3.5 py-3 transition-colors duration-150',
        'has-checked:border-accent',
        indicatorId
          ? undefined
          : 'has-checked:bg-accent-subtle has-checked:shadow-[inset_0_0_0_1px_var(--accent)]',
        className,
      )}
    >
      {indicatorId && props.checked && (
        <ActiveIndicator
          layoutId={indicatorId}
          pulse={highlight}
          className={cx('-inset-px', CHECKED_CARD)}
        />
      )}
      <input
        type="radio"
        className={cx(BOX, 'rounded-full checked:border-[5px] checked:border-accent')}
        {...props}
      />
      <span className="flex flex-col">
        <span className="text-base">{label}</span>
        {description && <span className="mt-0.5 text-xs text-text-3">{description}</span>}
      </span>
    </label>
  );
}
